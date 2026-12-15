import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AdminChangelogView } from './components/AdminChangelogView';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { AppSidebar } from './components/AppSidebar';
import { AuthGate } from './components/AuthGate';
import {
  BatchImportProgress,
  BatchImportResult,
  BatchPdfImportPayload,
} from './components/AdminPdfImportView';
import { CanvasWorkspace } from './components/CanvasWorkspace';
import { ClearDatabaseModal } from './components/ClearDatabaseModal';
import { DeveloperFooter } from './components/DeveloperFooter';
import { ExtraacademicaWorkspaceView } from './components/ExtraacademicaWorkspaceView';
import { FormatToolbar } from './components/FormatToolbar';
import { HeaderBar, WorkspaceTab } from './components/HeaderBar';
import { InspectorSidebar } from './components/InspectorSidebar';
import {
  LapsosHistorialView,
  NewSchoolYearPromotionPlan,
} from './components/LapsosHistorialView';
import { LapsoSwitchConfirmModal } from './components/LapsoSwitchConfirmModal';
import { PhpExportModal } from './components/PhpExportModal';
import { RevisionIndicadoresView } from './components/RevisionIndicadoresView';
import { SchoolBoletasView } from './components/SchoolBoletasView';
import { SaveStatusToast, SaveToastState } from './components/SaveStatusToast';
import {
  getNotificationVersionKey,
  type TeacherRecommendationNotification,
} from './components/TeacherNotificationsBell';
import { TransferStudentsConfig } from './components/StudentRegisterTransferModals';
import { SupabaseConfigView } from './components/SupabaseConfigView';
import { TemplatesModal } from './components/TemplatesModal';
import {
  UnsavedModuleChanges,
  UnsavedNavigationModal,
} from './components/UnsavedNavigationModal';
import {
  APP_ROUTES,
  SLUG_TO_GRADO,
  getDefaultRouteForSession,
  getExtraEvaluarRoute,
  getExtraIndicadoresRoute,
  getGradeBoletasRoute,
  getIndicadoresRoute,
  getRevisionIndicadoresRoute,
  getRouteDocumentTitle,
  getRouteForWorkspace,
  getStudentBoletaRoute,
  loadStoredSession,
  parseAppRoute,
  sanitizePostLoginRedirect,
  saveStoredSession,
} from './routes';
import { createSeedSchoolState } from './data/seedSchoolData';
import { createBlankTemplate, getStarterTemplates } from './data/starterTemplates';
import {
  clearDatabaseInSupabase,
  deletePlantillaFromSupabase,
  fetchAdminUsuarioFromSupabase,
  fetchAdministradoresFromSupabase,
  fetchAllPlantillasFromSupabase,
  fetchMaestrasFromSupabase,
  fetchProfesoresExtraacademicaFromSupabase,
  fetchSchoolStateFromSupabase,
  fetchSupervisoresFromSupabase,
  getEnvSupabaseConfig,
  isSupabaseConfigured,
  loadLocalSchoolState,
  type SupabasePlantillaItem,
  persistBatchImportToSupabase,
  pushActiveTemplateToSupabase,
  pushAdministradoresToSupabase,
  pushAuditoriaActualizacionesToSupabase,
  pushBoletasBatch,
  pushConfiguracionPlantelStrict,
  pushControlPeriodosLapsosToSupabase,
  pushEstudianteAndBoleta,
  pushEstudiantesBatch,
  pushExtraacademicaEvaluacionesToSupabase,
  pushExtraacademicaIndicadoresToSupabase,
  pushHistorialPeriodosToSupabase,
  pushIndicadoresBancoToSupabase,
  pushIndicadoresOrdenToSupabase,
  pushInstrumentoEvaluacion,
  pushMaestra,
  pushMaestrasBatch,
  pushProfesoresExtraacademicaToSupabase,
  pushSupervisoresToSupabase,
  removeEstudianteFromSupabase,
  removeInstrumentoEvaluacionFromSupabase,
  removeMaestraFromSupabase,
  saveLocalSchoolState,
  saveStoredSupabaseConfig,
  syncAllStateToSupabase,
  testSupabaseConnection,
  verifyAdminUsernameInSupabase,
} from './services/supabaseService';
import {
  Administrador,
  AuditoriaActualizaciones,
  BoletaInforme,
  ConfiguracionPlantel,
  ControlPeriodosLapsos,
  EstadoLapsoInfo,
  Estudiante,
  ExtraacademicaEvaluacionesMap,
  ExtraacademicaIndicadoresBanco,
  GRADOS_ESCOLARES,
  GradoEscolar,
  HistorialPeriodoEscolar,
  INICIAL_NIVELES,
  IndicadorBase,
  IndicadorEvaluado,
  IndicadorNivel,
  IndicadorVineta,
  InstrumentoEvaluacion,
  LAPSOS_ESCOLARES,
  LapsoAcademicoSnapshot,
  MATERIAS_EXTRAACADEMICAS,
  Maestra,
  MateriaExtraacademica,
  NumeroLapso,
  ProfesorExtraacademica,
  RegistroActualizacion,
  RevisionSupervisorIndicador,
  SchoolDatabaseState,
  SupabaseConnectionConfig,
  Supervisor,
  UserSession,
  WorkspaceSection,
  compareAdministradores,
  compareEstudiantesByGradoAndName,
  compareMaestrasByGrado,
  compareProfesoresExtraacademica,
  compareSupervisores,
  createDefaultEstadosLapsos,
  detectLapsoFromAnioEscolar,
  doesIndicatorApplyToStudent,
  extractPeriodoEscolarFromAnio,
  formatAnioEscolarWithLapso,
  getGradoOrderIndex,
  getLapsoLabel,
  getMaestraGrados,
  getSessionGrados,
  hasAdminAccess,
  hasSessionGradeAccess,
  isInicialNivel,
  isMateriaExtraacademica,
  isSuperAdminSession,
  normalizeEstudianteIds,
  normalizeIndicadorVineta,
} from './types/school';
import {
  CanvasElement,
  ImageElement,
  Orientation,
  PageConfig,
  PaperPreset,
  SelectedCellRef,
  ShapeElement,
  TableCell,
  TableElement,
  TemplateDocument,
  TextElement,
  TextStyle,
} from './types/template';
import {
  buildBoletaSampleMap,
  buildBoletaWithExtraacademica,
} from './utils/boletaMapper';
import {
  PAPER_PRESETS,
  getElementVisualHeightMm,
  getPageDimensionsMm,
  getTableTotalWidthMm,
  isTableDisordered,
  repairDisorderedTable,
  roundMm,
  scaleTableHeightMm,
  scaleTableWidthMm,
} from './utils/paperSizes';
import {
  deleteSavedTemplate,
  exportTemplateAsJsonFile,
  loadSavedTemplates,
  saveActiveDocument,
  upsertSavedTemplate,
} from './utils/templateStorage';
import {
  DEFAULT_ADMIN_USERNAME,
  RESERVED_ADMIN_USERNAMES,
  isReservedAdminUsername,
  normalizeAdminUsername,
  normalizeExistingAdministradoresSafe,
  normalizeExistingMaestrasSafe,
  normalizeExistingProfesoresExtraSafe,
  normalizeExistingSupervisoresSafe,
  normalizeTeacherUsername,
  parseGradosField,
  reconcileAndRepairMaestras,
  suggestUniqueTeacherUsername,
  validateAdminUsername,
  validateAdministradorUsername,
  validateExtraTeacherUsername,
  validateSupervisorUsername,
  validateTeacherUsername,
} from './utils/teacherAccounts';

function cloneDoc(doc: TemplateDocument): TemplateDocument {
  return JSON.parse(JSON.stringify(doc)) as TemplateDocument;
}

function normalizeImportCompareText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeImportDigits(value: string | undefined): string {
  return (value ?? '').replace(/\D/g, '');
}

function normalizeImportFullNameKey(nombres: string, apellidos: string): string {
  return `${normalizeImportCompareText(nombres)}::${normalizeImportCompareText(apellidos)}`;
}

function makeDefaultTextStyle(overrides: Partial<TextStyle> = {}): TextStyle {
  return {
    fontFamily: 'Arial',
    fontSizePt: 11,
    bold: false,
    italic: false,
    underline: false,
    color: '#0F172A',
    align: 'L',
    lineHeightMm: 5.5,
    ...overrides,
  };
}

const LEGAL_RESTORE_V1_KEY = 'pliego_fpdf_restore_legal_v1';
const TABLE_CLEANUP_V3_KEY = 'pliego_fpdf_table_clean_v3';

function cleanBoletaTableTemplate(
  doc: TemplateDocument,
  latestBoletaTemplate: TemplateDocument
): TemplateDocument {
  let runLegacyColCheck = false;
  try {
    if (localStorage.getItem(TABLE_CLEANUP_V3_KEY) !== '1') {
      runLegacyColCheck = true;
      localStorage.setItem(TABLE_CLEANUP_V3_KEY, '1');
    }
  } catch {
    // Ignore storage access errors
  }

  const latestTable = latestBoletaTemplate.elements.find(
    (e): e is TableElement => e.id === 'bol_tabla_indicadores' && e.type === 'table'
  );
  let changed = false;
  const nextElements = doc.elements.map((el) => {
    if (el.type !== 'table') return el;
    const tbl = el as TableElement;
    if (tbl.id !== 'bol_tabla_indicadores' && tbl.dynamicMode !== 'literal_matrix') {
      return el;
    }

    let updated: TableElement = tbl;

    // Fix legacy cramped columns [114, 15.5, 16.5, 17, 17] or [105, 17.5, 17.5, 20, 20] that wrapped EN PROCESO
    const isVeryOld114Cols =
      tbl.columnWidthsMm.length === 5 &&
      Math.abs(tbl.columnWidthsMm[0] - 114) < 0.2 &&
      Math.abs(tbl.columnWidthsMm[1] - 15.5) < 0.2;
    const isLegacy105Cols =
      tbl.columnWidthsMm.length === 5 &&
      Math.abs(tbl.columnWidthsMm[0] - 105) < 0.2 &&
      Math.abs(tbl.columnWidthsMm[1] - 17.5) < 0.2 &&
      Math.abs(tbl.columnWidthsMm[2] - 17.5) < 0.2;

    if ((isVeryOld114Cols || isLegacy105Cols) && latestTable) {
      changed = true;
      updated = {
        ...updated,
        columnWidthsMm: [...latestTable.columnWidthsMm],
        widthMm: latestTable.widthMm,
        rowHeightsMm:
          updated.rowHeightsMm.length === 3
            ? [Math.max(9, updated.rowHeightsMm[0]), updated.rowHeightsMm[1], updated.rowHeightsMm[2]]
            : updated.rowHeightsMm,
        cellPaddingMm: Math.min(updated.cellPaddingMm, 1.2),
      };
    }

    // Clear accidental per-cell width overrides, keep 'EN PROCESO' on one line, and replace 'X' marks with '✓'
    let cellTouched = false;
    const cleanedCells = updated.cells.map((row, rIdx) =>
      row.map((cell, cIdx) => {
        let nextCell = cell;
        if (nextCell.widthMm !== undefined) {
          const { widthMm: _removed, ...rest } = nextCell;
          nextCell = rest;
          cellTouched = true;
        }
        if (rIdx === 0 && cIdx > 0 && /^EN\s*\n\s*PROCESO$/i.test(nextCell.content.trim())) {
          nextCell = { ...nextCell, content: 'EN PROCESO' };
          cellTouched = true;
        }
        if (rIdx === 0 && cIdx > 0 && isVeryOld114Cols && runLegacyColCheck) {
          nextCell = {
            ...nextCell,
            textStyle: {
              ...nextCell.textStyle,
              fontSizePt: 6.5,
              lineHeightMm: 3.1,
            },
          };
          cellTouched = true;
        }
        if (rIdx > 0 && cIdx > 0 && nextCell.content.trim().toUpperCase() === 'X') {
          nextCell = { ...nextCell, content: '✓' };
          cellTouched = true;
        }
        return nextCell;
      })
    );

    if (cellTouched) {
      changed = true;
      updated = {
        ...updated,
        cells: cleanedCells,
        widthMm: roundMm(updated.columnWidthsMm.reduce((a, b) => a + b, 0)),
      };
    }

    return updated;
  });

  if (!changed) return doc;
  return { ...doc, elements: nextElements };
}

function buildSnapshotFromSchoolState(
  state: SchoolDatabaseState,
  lapso: NumeroLapso
): LapsoAcademicoSnapshot {
  const deepClone = <T,>(val: T): T => JSON.parse(JSON.stringify(val)) as T;
  const banco: Partial<Record<GradoEscolar, IndicadorBase[]>> = {};
  for (const g of GRADOS_ESCOLARES) {
    const stored = state.indicadoresBanco?.[g];
    if (Array.isArray(stored) && stored.length > 0) {
      banco[g] = deepClone(stored);
    } else {
      const seen = new Set<string>();
      const derived: IndicadorBase[] = [];
      for (const bol of state.boletas) {
        if (bol.grado !== g) continue;
        for (const ind of bol.indicadores) {
          const dedupeKey = `${ind.area.trim().toLowerCase()}::${ind.descripcion.trim().toLowerCase()}`;
          if (!seen.has(dedupeKey)) {
            seen.add(dedupeKey);
            derived.push({
              id: ind.id,
              area: ind.area,
              descripcion: ind.descripcion,
              vineta: normalizeIndicadorVineta(ind.vineta),
            });
          }
        }
      }
      banco[g] = derived;
    }
  }
  return {
    numero: lapso,
    boletas: deepClone(state.boletas),
    indicadoresBanco: banco,
    indicadoresOrdenPorGrado: deepClone(state.indicadoresOrdenPorGrado ?? {}),
    indicadoresOrdenPorEstudiante: deepClone(
      state.indicadoresOrdenPorEstudiante ?? {}
    ),
    extraacademicaIndicadoresBanco: deepClone(
      state.extraacademicaIndicadoresBanco ?? {}
    ),
    extraacademicaEvaluaciones: deepClone(
      state.extraacademicaEvaluaciones ?? {}
    ),
    instrumentosEvaluacion: deepClone(state.instrumentosEvaluacion ?? []),
    updatedAt: new Date().toISOString(),
  };
}

function resolveControlPeriodosLapsos(
  state: SchoolDatabaseState
): ControlPeriodosLapsos {
  const existing = state.controlPeriodosLapsos;
  const detectedPeriodo = extractPeriodoEscolarFromAnio(
    state.configuracionPlantel.anioEscolar
  );
  const detectedLapso = detectLapsoFromAnioEscolar(
    state.configuracionPlantel.anioEscolar
  );
  const lapsoActivo: NumeroLapso =
    existing?.lapsoActivo === 1 ||
    existing?.lapsoActivo === 2 ||
    existing?.lapsoActivo === 3
      ? existing.lapsoActivo
      : detectedLapso;
  const defaultEstados = createDefaultEstadosLapsos();
  const estadosLapsos: Record<NumeroLapso, EstadoLapsoInfo> = {
    1: existing?.estadosLapsos?.[1] ?? defaultEstados[1],
    2: existing?.estadosLapsos?.[2] ?? defaultEstados[2],
    3: existing?.estadosLapsos?.[3] ?? defaultEstados[3],
  };
  const lapsosData = { ...(existing?.lapsosData ?? {}) };
  if (!lapsosData[lapsoActivo]) {
    lapsosData[lapsoActivo] = buildSnapshotFromSchoolState(state, lapsoActivo);
  }
  return {
    periodoEscolarActual: existing?.periodoEscolarActual || detectedPeriodo,
    lapsoActivo,
    estadosLapsos,
    lapsosData,
  };
}

function resolveActiveTeacherNameForGrade(
  maestras: Maestra[],
  grado: GradoEscolar
): string {
  const names = maestras
    .filter((m) => m.activa && getMaestraGrados(m).includes(grado))
    .map((m) => m.nombre.trim())
    .filter(Boolean);
  if (names.length === 0) return '';
  return Array.from(new Set(names)).join(' / ');
}

function syncTeacherNamesInBoletas(
  boletas: BoletaInforme[],
  maestras: Maestra[],
  targetGrades: Set<GradoEscolar> | undefined,
  nowIso: string
): { boletas: BoletaInforme[]; touched: BoletaInforme[]; changed: boolean } {
  const touched: BoletaInforme[] = [];
  let changed = false;
  const nextBoletas = boletas.map((b) => {
    if (targetGrades && !targetGrades.has(b.grado)) return b;
    const resolvedName = resolveActiveTeacherNameForGrade(maestras, b.grado);
    if (!resolvedName || (b.docenteNombre ?? '') === resolvedName) return b;
    changed = true;
    const updated: BoletaInforme = {
      ...b,
      docenteNombre: resolvedName,
      updatedAt: nowIso,
    };
    touched.push(updated);
    return updated;
  });
  return { boletas: changed ? nextBoletas : boletas, touched, changed };
}

function syncTeacherNamesAcrossOpenLapsos(
  state: SchoolDatabaseState,
  targetGrades?: Set<GradoEscolar>,
  alwaysIncludeActiveLapso = true
): { nextState: SchoolDatabaseState; touchedActiveBoletas: BoletaInforme[] } {
  const nowIso = new Date().toISOString();
  const control = resolveControlPeriodosLapsos(state);
  const activeClosed = Boolean(control.estadosLapsos[control.lapsoActivo]?.cerrado);

  let touchedActiveBoletas: BoletaInforme[] = [];
  let nextBoletas = state.boletas;
  if (!activeClosed || alwaysIncludeActiveLapso) {
    const activeSync = syncTeacherNamesInBoletas(
      state.boletas,
      state.maestras,
      targetGrades,
      nowIso
    );
    nextBoletas = activeSync.boletas;
    touchedActiveBoletas = activeSync.touched;
  }

  const nextLapsosData = { ...control.lapsosData };
  let lapsosChanged = false;
  for (const lapsoCfg of LAPSOS_ESCOLARES) {
    const num = lapsoCfg.numero;
    const snap = nextLapsosData[num];
    if (!snap) continue;
    const isClosed = Boolean(control.estadosLapsos[num]?.cerrado);
    const shouldSyncSnap =
      !isClosed || (alwaysIncludeActiveLapso && num === control.lapsoActivo);
    if (!shouldSyncSnap) continue;
    const snapSync = syncTeacherNamesInBoletas(
      Array.isArray(snap.boletas) ? snap.boletas : [],
      state.maestras,
      targetGrades,
      nowIso
    );
    if (snapSync.changed) {
      lapsosChanged = true;
      nextLapsosData[num] = {
        ...snap,
        boletas: snapSync.boletas,
        updatedAt: nowIso,
      };
    }
  }

  const baseWithLapsos: SchoolDatabaseState = {
    ...state,
    boletas: nextBoletas,
    controlPeriodosLapsos: lapsosChanged
      ? {
          ...control,
          lapsosData: nextLapsosData,
        }
      : control,
  };

  return {
    nextState: syncActiveLapsoSnapshotState(baseWithLapsos),
    touchedActiveBoletas,
  };
}

function syncActiveLapsoSnapshotState(
  state: SchoolDatabaseState
): SchoolDatabaseState {
  const control = resolveControlPeriodosLapsos(state);
  const snapshot = buildSnapshotFromSchoolState(state, control.lapsoActivo);
  return {
    ...state,
    controlPeriodosLapsos: {
      ...control,
      lapsosData: {
        ...control.lapsosData,
        [control.lapsoActivo]: snapshot,
      },
    },
  };
}

function migrateLegacySchoolState(
  state: SchoolDatabaseState,
  latestBoletaTemplate: TemplateDocument
): SchoolDatabaseState {
  const safeInputPlantilla =
    state.plantillaActiva &&
    state.plantillaActiva.page &&
    Array.isArray(state.plantillaActiva.elements)
      ? {
          ...state.plantillaActiva,
          sampleData: state.plantillaActiva.sampleData ?? {},
        }
      : cloneDoc(latestBoletaTemplate);

  const isLegacyTemplate =
    safeInputPlantilla.id === 'tpl_boleta_pedagogica' &&
    !safeInputPlantilla.elements.some((el) => el.id === 'bol_logo_gobierno');

  let needsLegalDefaultRestore = false;
  try {
    if (localStorage.getItem(LEGAL_RESTORE_V1_KEY) !== '1') {
      needsLegalDefaultRestore =
        safeInputPlantilla.id === 'tpl_boleta_pedagogica' &&
        safeInputPlantilla.page.preset === 'a4';
      localStorage.setItem(LEGAL_RESTORE_V1_KEY, '1');
    }
  } catch {
    // Ignore storage access errors
  }

  const basePlantilla =
    isLegacyTemplate || needsLegalDefaultRestore
      ? cloneDoc(latestBoletaTemplate)
      : safeInputPlantilla;
  const cleanedPlantilla = cleanBoletaTableTemplate(basePlantilla, latestBoletaTemplate);

  // Actualiza etiqueta estática 'C. E.:' a '{{cedula_etiqueta}}' para alternar dinámicamente entre C. E.: y C. I.:
  const hasStaticCeLabel = cleanedPlantilla.elements.some(
    (el) => el.id === 'bol_lbl_ce' && el.type === 'text' && el.content.trim() === 'C. E.:'
  );
  const plantillaActiva: TemplateDocument = hasStaticCeLabel
    ? {
        ...cleanedPlantilla,
        sampleData: {
          ...(cleanedPlantilla.sampleData ?? {}),
          cedula_etiqueta: cleanedPlantilla.sampleData?.cedula_etiqueta ?? 'C. E.:',
          tipo_cedula: cleanedPlantilla.sampleData?.tipo_cedula ?? 'C.E.',
        },
        elements: cleanedPlantilla.elements.map((el) =>
          el.id === 'bol_lbl_ce' && el.type === 'text' && el.content.trim() === 'C. E.:'
            ? { ...el, name: 'Etiqueta C.E. / C.I.', content: '{{cedula_etiqueta}}' }
            : el
        ),
      }
    : cleanedPlantilla;

  const cfg = state.configuracionPlantel ?? {
    id: 'plantel_principal',
    nombrePlantel: 'U. E. P. ADVENTISTA VENEZUELA',
    codigoPlantel: 'PD-00130705',
    nombreDirectora: 'Prof. Lcda. Lucibell Medina',
    cargoDirectora: 'Directora',
    anioEscolar: '1er LAPSO, AÑO ESCOLAR 2025-2026',
    usuarioAdmin: DEFAULT_ADMIN_USERNAME,
    updatedAt: new Date().toISOString(),
  };
  const normalizedAdminUser =
    normalizeAdminUsername(cfg.usuarioAdmin ?? '') || DEFAULT_ADMIN_USERNAME;
  const nextPlantel: ConfiguracionPlantel = {
    ...cfg,
    nombrePlantel:
      cfg.nombrePlantel === 'U.E. Colegio Bolivariano del Valle'
        ? 'U. E. P. ADVENTISTA VENEZUELA'
        : cfg.nombrePlantel ?? 'U. E. P. ADVENTISTA VENEZUELA',
    codigoPlantel: cfg.codigoPlantel ?? 'PD-00130705',
    anioEscolar:
      cfg.anioEscolar === '2026 - 2027'
        ? '1er LAPSO, AÑO ESCOLAR 2025-2026'
        : cfg.anioEscolar ?? '1er LAPSO, AÑO ESCOLAR 2025-2026',
    usuarioAdmin: normalizedAdminUser,
  };

  const nextMaestras = normalizeExistingMaestrasSafe(
    Array.isArray(state.maestras) ? state.maestras : [],
    normalizedAdminUser
  );
  const nextProfesoresExtra = normalizeExistingProfesoresExtraSafe(
    Array.isArray(state.profesoresExtraacademica) ? state.profesoresExtraacademica : [],
    nextMaestras,
    normalizedAdminUser
  ).sort(compareProfesoresExtraacademica);
  const nextSupervisores = normalizeExistingSupervisoresSafe(
    Array.isArray(state.supervisores) ? state.supervisores : [],
    nextMaestras,
    nextProfesoresExtra,
    normalizedAdminUser
  ).sort(compareSupervisores);
  const nextAdministradores = normalizeExistingAdministradoresSafe(
    Array.isArray(state.administradores) ? state.administradores : [],
    nextMaestras,
    nextProfesoresExtra,
    nextSupervisores,
    normalizedAdminUser
  ).sort(compareAdministradores);

  const nextEstudiantes = (Array.isArray(state.estudiantes) ? state.estudiantes : [])
    .filter((e): e is Estudiante => Boolean(e && e.id))
    .map((e, idx) => ({
      ...e,
      nombres: String(e.nombres ?? ''),
      apellidos: String(e.apellidos ?? ''),
      lugarNacimiento: String(e.lugarNacimiento ?? ''),
      fechaNacimiento: String(e.fechaNacimiento ?? ''),
      representante: String(e.representante ?? ''),
      tipoCedula: e.tipoCedula ?? 'C.E.',
      cedulaEscolar: e.cedulaEscolar ?? String(36987228 + idx * 117),
      seccion: e.seccion ?? 'A',
    }))
    .sort(compareEstudiantesByGradoAndName);

  const nextBoletas = (Array.isArray(state.boletas) ? state.boletas : [])
    .filter((b): b is BoletaInforme => Boolean(b && b.id && b.estudianteId))
    .map((b) => ({
      ...b,
      titulo:
        b.titulo === 'INFORME DESCRIPTIVO DE ACTUACIÓN ESCOLAR'
          ? 'INFORME PEDAGÓGICO – EDUCACIÓN PRIMARIA'
          : String(b.titulo ?? ''),
      docenteNombre: String(b.docenteNombre ?? ''),
      fechaEntrega: String(b.fechaEntrega ?? ''),
      proyectoAprendizaje: String(b.proyectoAprendizaje ?? ''),
      recomendaciones: String(b.recomendaciones ?? ''),
      indicadores: Array.isArray(b.indicadores)
        ? b.indicadores
            .filter((ind): ind is IndicadorEvaluado => Boolean(ind && ind.id))
            .map((ind) => ({
              ...ind,
              area: String(ind.area ?? ''),
              descripcion: String(ind.descripcion ?? ''),
              nivel: ind.nivel ?? '',
              vineta: normalizeIndicadorVineta(ind.vineta),
            }))
        : [],
    }));

  const normalizedBaseState: SchoolDatabaseState = {
    ...state,
    configuracionPlantel: nextPlantel,
    maestras: nextMaestras,
    profesoresExtraacademica: nextProfesoresExtra,
    supervisores: nextSupervisores,
    administradores: nextAdministradores,
    extraacademicaIndicadoresBanco: state.extraacademicaIndicadoresBanco ?? {},
    extraacademicaEvaluaciones: state.extraacademicaEvaluaciones ?? {},
    estudiantes: nextEstudiantes,
    boletas: nextBoletas,
    plantillaActiva,
    instrumentosEvaluacion: Array.isArray(state.instrumentosEvaluacion)
      ? state.instrumentosEvaluacion
      : [],
    historialPeriodos: Array.isArray(state.historialPeriodos)
      ? state.historialPeriodos
      : [],
  };

  return {
    ...normalizedBaseState,
    controlPeriodosLapsos: resolveControlPeriodosLapsos(normalizedBaseState),
  };
}

function reconcileBoletasWithIndicadoresBanco(
  state: SchoolDatabaseState
): SchoolDatabaseState {
  const banco = state.indicadoresBanco;
  if (!banco) return state;

  let changed = false;
  const nextBoletas = state.boletas.map((b) => {
    const curIndicadores = Array.isArray(b.indicadores) ? b.indicadores : [];
    const gradeBank = banco[b.grado];
    if (!Array.isArray(gradeBank) || gradeBank.length === 0) {
      return Array.isArray(b.indicadores) ? b : { ...b, indicadores: [] };
    }

    const mapped: IndicadorEvaluado[] = gradeBank
      .filter((base) => base && base.id && doesIndicatorApplyToStudent(base, b.estudianteId))
      .map((base) => {
        const normBaseDesc = String(base.descripcion ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
        const baseAreaNorm = String(base.area ?? '').trim().toLowerCase();
        const existingById = curIndicadores.find((i) => i.id === base.id);
        const existingByAreaAndDesc =
          existingById ??
          curIndicadores.find(
            (i) =>
              String(i.area ?? '').trim().toLowerCase() === baseAreaNorm &&
              String(i.descripcion ?? '').trim().replace(/\s+/g, ' ').toLowerCase() === normBaseDesc
          );
        const existingByDesc =
          existingByAreaAndDesc ??
          curIndicadores.find(
            (i) => String(i.descripcion ?? '').trim().replace(/\s+/g, ' ').toLowerCase() === normBaseDesc
          );
        return {
          id: base.id,
          area: String(base.area ?? ''),
          descripcion: String(base.descripcion ?? ''),
          nivel: existingByDesc?.nivel ?? '',
          vineta: normalizeIndicadorVineta(base.vineta),
        };
      });

    const isSame =
      mapped.length === curIndicadores.length &&
      mapped.every((ind, idx) => {
        const cur = curIndicadores[idx];
        return (
          cur &&
          cur.id === ind.id &&
          cur.area === ind.area &&
          cur.descripcion === ind.descripcion &&
          cur.nivel === ind.nivel &&
          normalizeIndicadorVineta(cur.vineta) === ind.vineta
        );
      });

    if (isSame) return b;
    changed = true;
    return { ...b, indicadores: mapped };
  });

  if (!changed) return state;
  return { ...state, boletas: nextBoletas };
}

export default function App() {
  const starterTemplates = useMemo(() => getStarterTemplates(), []);

  // Estado principal escolar (plantel, maestras, estudiantes, boletas, plantilla activa)
  const [schoolState, setSchoolState] = useState<SchoolDatabaseState>(() => {
    const local = loadLocalSchoolState();
    return local
      ? migrateLegacySchoolState(local, starterTemplates[0])
      : createSeedSchoolState();
  });
  const schoolStateRef = useRef<SchoolDatabaseState>(schoolState);
  schoolStateRef.current = schoolState;

  // Enrutamiento por URL (React Router) y sesión persistida en sessionStorage para recargas en Vercel
  const location = useLocation();
  const navigate = useNavigate();
  const parsedRoute = useMemo(
    () => parseAppRoute(location.pathname),
    [location.pathname]
  );

  const [session, setSession] = useState<UserSession | null>(() =>
    loadStoredSession()
  );
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  useEffect(() => {
    saveStoredSession(session);
  }, [session]);

  useEffect(() => {
    document.title = getRouteDocumentTitle(parsedRoute, Boolean(session), session);
  }, [parsedRoute, session]);

  // Configuración de Supabase (desde .env o configurable en sesión)
  const [supabaseConfig, setSupabaseConfig] = useState<SupabaseConnectionConfig>(() =>
    getEnvSupabaseConfig()
  );
  const supabaseReady = isSupabaseConfigured(supabaseConfig);

  // Estado del editor visual FPDF (sincronizado con schoolState.plantillaActiva)
  const doc = schoolState.plantillaActiva;

  const setDoc = useCallback(
    (updater: TemplateDocument | ((prev: TemplateDocument) => TemplateDocument)) => {
      setSchoolState((prevSchool) => {
        const nextTemplate =
          typeof updater === 'function'
            ? updater(prevSchool.plantillaActiva)
            : updater;
        return {
          ...prevSchool,
          plantillaActiva: nextTemplate,
        };
      });
    },
    []
  );

  const activeControlPeriodos = useMemo(
    () => resolveControlPeriodosLapsos(schoolState),
    [schoolState]
  );
  const activeLapso: NumeroLapso = activeControlPeriodos.lapsoActivo;
  const isActiveLapsoClosed = Boolean(
    activeControlPeriodos.estadosLapsos[activeLapso]?.cerrado
  );
  const isReadOnlyLapso = isActiveLapsoClosed && !hasAdminAccess(session);

  const isStateReadOnlyForSession = useCallback(
    (stateSnapshot: SchoolDatabaseState): boolean => {
      if (hasAdminAccess(session)) return false;
      const ctrl = resolveControlPeriodosLapsos(stateSnapshot);
      return Boolean(ctrl.estadosLapsos[ctrl.lapsoActivo]?.cerrado);
    },
    [session]
  );

  const [savedTemplates, setSavedTemplates] = useState<TemplateDocument[]>(() =>
    loadSavedTemplates()
  );
  const [remotePlantillas, setRemotePlantillas] = useState<SupabasePlantillaItem[]>([]);

  const [historyPast, setHistoryPast] = useState<TemplateDocument[]>([]);
  const [historyFuture, setHistoryFuture] = useState<TemplateDocument[]>([]);
  const lastCommittedRef = useRef<TemplateDocument>(doc);

  const [selectedId, setSelectedId] = useState<string | null>(
    doc.elements[0]?.id ?? null
  );
  const [selectedCell, setSelectedCell] = useState<SelectedCellRef | null>(null);
  const [zoom, setZoom] = useState<number>(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 0.45 : 0.8
  );
  const [mobileEditorPane, setMobileEditorPane] = useState<'lienzo' | 'inspector'>('lienzo');
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [previewWithData, setPreviewWithData] = useState<boolean>(false);

  const [templatesModalOpen, setTemplatesModalOpen] = useState(false);
  const [phpModalOpen, setPhpModalOpen] = useState(false);
  const [clearDbModalOpen, setClearDbModalOpen] = useState(false);
  const [pendingLapsoSwitch, setPendingLapsoSwitch] = useState<{
    targetLapso: NumeroLapso;
    resolve: (confirmed: boolean) => void;
  } | null>(null);
  const unsavedChangesRef = useRef<UnsavedModuleChanges | null>(null);
  const [pendingUnsavedNav, setPendingUnsavedNav] = useState<{
    unsaved: UnsavedModuleChanges;
    targetLabel: string;
    onConfirmLeave: () => void;
  } | null>(null);

  const handleReportUnsavedChanges = useCallback(
    (state: UnsavedModuleChanges | null) => {
      unsavedChangesRef.current =
        state && state.items.length > 0 ? state : null;
    },
    []
  );

  const runWithUnsavedGuard = useCallback(
    (targetLabel: string, onProceed: () => void) => {
      const current = unsavedChangesRef.current;
      if (current && current.items.length > 0) {
        setPendingUnsavedNav({
          unsaved: current,
          targetLabel,
          onConfirmLeave: onProceed,
        });
        return;
      }
      onProceed();
    },
    []
  );

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      const current = unsavedChangesRef.current;
      if (current && current.items.length > 0) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);
  const [justSaved, setJustSaved] = useState(false);
  const [templateSaveError, setTemplateSaveError] = useState<string | null>(null);
  const [supabaseSyncError, setSupabaseSyncError] = useState<string | null>(null);

  const [remoteBootReady, setRemoteBootReady] = useState<boolean>(() => !supabaseReady);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const hasLoadedRemoteRef = useRef<boolean>(!supabaseReady);
  const lastRemoteTemplateJsonRef = useRef<string | null>(null);
  const studentBoletaInFlightRef = useRef<Set<string>>(new Set());
  const studentBoletaPendingRef = useRef<Set<string>>(new Set());
  const studentBoletaPromiseMapRef = useRef<
    Map<string, Promise<{ ok: boolean; error?: string }>>
  >(new Map());
  const bankSavePromiseRef = useRef<Promise<{ ok: boolean; error?: string }> | null>(
    null
  );
  const bankPendingGradesRef = useRef<Set<GradoEscolar>>(new Set());

  const [saveToast, setSaveToast] = useState<SaveToastState>({
    status: 'idle',
    message: '',
  });
  const activeSavesCountRef = useRef<number>(0);
  const pendingDebounceTimersRef = useRef<Map<string, number>>(new Map());
  const saveToastDismissTimerRef = useRef<number | null>(null);
  const hasPendingSaveErrorRef = useRef<string | null>(null);
  const lastSuccessSaveMsgRef = useRef<string>('Guardado correctamente');

  const clearSaveToastDismissTimer = useCallback(() => {
    if (saveToastDismissTimerRef.current !== null) {
      window.clearTimeout(saveToastDismissTimerRef.current);
      saveToastDismissTimerRef.current = null;
    }
  }, []);

  const dismissSaveToast = useCallback(() => {
    clearSaveToastDismissTimer();
    hasPendingSaveErrorRef.current = null;
    setSaveToast({ status: 'idle', message: '' });
  }, [clearSaveToastDismissTimer]);

  const beginSaveFeedback = useCallback(
    (savingMsg = 'Guardando cambios...') => {
      clearSaveToastDismissTimer();
      hasPendingSaveErrorRef.current = null;
      setSaveToast({ status: 'saving', message: savingMsg });
    },
    [clearSaveToastDismissTimer]
  );

  const finalizeSaveFeedbackIfIdle = useCallback(
    (successMsg?: string) => {
      if (successMsg) {
        lastSuccessSaveMsgRef.current = successMsg;
      }
      if (
        activeSavesCountRef.current > 0 ||
        pendingDebounceTimersRef.current.size > 0
      ) {
        return;
      }
      clearSaveToastDismissTimer();
      const errMsg = hasPendingSaveErrorRef.current;
      hasPendingSaveErrorRef.current = null;
      if (errMsg) {
        setSaveToast({ status: 'error', message: errMsg });
        return;
      }
      setSaveToast({
        status: 'saved',
        message: successMsg || lastSuccessSaveMsgRef.current || 'Guardado correctamente',
      });
      saveToastDismissTimerRef.current = window.setTimeout(() => {
        saveToastDismissTimerRef.current = null;
        setSaveToast((cur) =>
          cur.status === 'saved' ? { status: 'idle', message: '' } : cur
        );
      }, 2400);
    },
    [clearSaveToastDismissTimer]
  );

  const runTrackedSave = useCallback(
    async <T,>(
      task: () => Promise<T>,
      isOk: (res: T) => boolean,
      opts?: {
        savingMsg?: string;
        successMsg?: string;
        getError?: (res: T) => string | undefined;
      }
    ): Promise<T> => {
      beginSaveFeedback(opts?.savingMsg ?? 'Guardando cambios...');
      activeSavesCountRef.current += 1;
      try {
        const res = await task();
        if (!isOk(res)) {
          hasPendingSaveErrorRef.current =
            opts?.getError?.(res) ?? 'No se pudieron guardar los cambios.';
        }
        return res;
      } catch (err) {
        hasPendingSaveErrorRef.current =
          err instanceof Error ? err.message : 'Error inesperado al guardar.';
        throw err;
      } finally {
        activeSavesCountRef.current = Math.max(0, activeSavesCountRef.current - 1);
        finalizeSaveFeedbackIfIdle(opts?.successMsg ?? 'Guardado correctamente');
      }
    },
    [beginSaveFeedback, finalizeSaveFeedbackIfIdle]
  );

  const scheduleDebouncedSave = useCallback(
    (
      key: string,
      delayMs: number,
      task: () => Promise<{ ok: boolean; error?: string }>,
      opts?: { savingMsg?: string; successMsg?: string }
    ) => {
      const existingTimer = pendingDebounceTimersRef.current.get(key);
      if (existingTimer !== undefined) {
        window.clearTimeout(existingTimer);
      }
      if (opts?.successMsg) {
        lastSuccessSaveMsgRef.current = opts.successMsg;
      }
      beginSaveFeedback(opts?.savingMsg ?? 'Guardando cambios...');
      const timer = window.setTimeout(() => {
        pendingDebounceTimersRef.current.delete(key);
        activeSavesCountRef.current += 1;
        void task()
          .then((res) => {
            if (!res.ok) {
              hasPendingSaveErrorRef.current =
                res.error ?? 'No se pudieron guardar los cambios.';
            }
          })
          .catch((err) => {
            hasPendingSaveErrorRef.current =
              err instanceof Error ? err.message : 'Error inesperado al guardar.';
          })
          .finally(() => {
            activeSavesCountRef.current = Math.max(
              0,
              activeSavesCountRef.current - 1
            );
            finalizeSaveFeedbackIfIdle(
              opts?.successMsg ?? 'Guardado correctamente'
            );
          });
      }, delayMs);
      pendingDebounceTimersRef.current.set(key, timer);
    },
    [beginSaveFeedback, finalizeSaveFeedbackIfIdle]
  );

  useEffect(() => {
    return () => {
      clearSaveToastDismissTimer();
      for (const timer of pendingDebounceTimersRef.current.values()) {
        window.clearTimeout(timer);
      }
      pendingDebounceTimersRef.current.clear();
    };
  }, [clearSaveToastDismissTimer]);

  // Persistencia local automática del estado escolar y plantilla activa
  useEffect(() => {
    saveLocalSchoolState(schoolState);
    saveActiveDocument(schoolState.plantillaActiva);
  }, [schoolState]);

  // Al iniciar con env vars de Supabase configuradas, intenta cargar estado remoto si existe
  useEffect(() => {
    if (!supabaseReady) {
      hasLoadedRemoteRef.current = true;
      setRemoteBootReady(true);
      return;
    }
    hasLoadedRemoteRef.current = false;
    setRemoteBootReady(false);
    let active = true;
    fetchSchoolStateFromSupabase(supabaseConfig, starterTemplates[0])
      .then((res) => {
        if (!active) return;
        if (res.remotePlantillas) {
          setRemotePlantillas(res.remotePlantillas);
        }
        if (res.ok && res.state) {
          const fetched = res.state;
          const migrated = migrateLegacySchoolState(
            {
              ...fetched,
              instrumentosEvaluacion: fetched.instrumentosEvaluacion ?? [],
            },
            starterTemplates[0]
          );
          const migratedJson = JSON.stringify(migrated.plantillaActiva);
          lastRemoteTemplateJsonRef.current = migratedJson;
          setSchoolState((prev) => {
            const isRemoteEmpty =
              fetched.estudiantes.length === 0 &&
              fetched.boletas.length === 0 &&
              fetched.maestras.length === 0;
            const resolvedBanco: Partial<Record<GradoEscolar, IndicadorBase[]>> | undefined =
              fetched.indicadoresBanco !== undefined
                ? fetched.indicadoresBanco
                : fetched.boletas.length === 0
                  ? {}
                  : undefined;
            const next = reconcileBoletasWithIndicadoresBanco({
              ...migrated,
              indicadoresBanco: resolvedBanco,
              profesoresExtraacademica:
                fetched.profesoresExtraacademica !== undefined
                  ? migrated.profesoresExtraacademica
                  : isRemoteEmpty
                    ? []
                    : prev.profesoresExtraacademica ?? [],
              supervisores:
                fetched.supervisores !== undefined
                  ? migrated.supervisores
                  : isRemoteEmpty
                    ? []
                    : prev.supervisores ?? [],
              administradores:
                fetched.administradores !== undefined
                  ? migrated.administradores
                  : isRemoteEmpty
                    ? []
                    : prev.administradores ?? [],
              extraacademicaIndicadoresBanco:
                fetched.extraacademicaIndicadoresBanco !== undefined
                  ? fetched.extraacademicaIndicadoresBanco
                  : fetched.estudiantes.length === 0 && fetched.boletas.length === 0
                    ? {}
                    : prev.extraacademicaIndicadoresBanco ?? {},
              extraacademicaEvaluaciones:
                fetched.extraacademicaEvaluaciones !== undefined
                  ? fetched.extraacademicaEvaluaciones
                  : fetched.estudiantes.length === 0 && fetched.boletas.length === 0
                    ? {}
                    : prev.extraacademicaEvaluaciones ?? {},
              indicadoresOrdenPorGrado:
                fetched.indicadoresOrdenPorGrado !== undefined
                  ? fetched.indicadoresOrdenPorGrado
                  : isRemoteEmpty
                    ? {}
                    : prev.indicadoresOrdenPorGrado ?? {},
              indicadoresOrdenPorEstudiante:
                fetched.indicadoresOrdenPorEstudiante !== undefined
                  ? fetched.indicadoresOrdenPorEstudiante
                  : isRemoteEmpty
                    ? {}
                    : prev.indicadoresOrdenPorEstudiante ?? {},
              instrumentosEvaluacion:
                fetched.instrumentosEvaluacion !== undefined
                  ? fetched.instrumentosEvaluacion
                  : prev.instrumentosEvaluacion ?? [],
              controlPeriodosLapsos:
                fetched.controlPeriodosLapsos ?? migrated.controlPeriodosLapsos,
              historialPeriodos:
                fetched.historialPeriodos !== undefined
                  ? fetched.historialPeriodos
                  : prev.historialPeriodos ?? [],
            });
            schoolStateRef.current = next;
            return next;
          });
        }
      })
      .catch(() => {
        // Mantiene el estado local seguro si ocurre un error de red
      })
      .finally(() => {
        if (!active) return;
        hasLoadedRemoteRef.current = true;
        setRemoteBootReady(true);
      });
    return () => {
      active = false;
    };
  }, [supabaseReady, supabaseConfig, starterTemplates]);

  // Guardado automático en Supabase solo cuando Superadministrador o Administrador edita dentro del editor visual
  useEffect(() => {
    if (
      !hasAdminAccess(session) ||
      parsedRoute.kind !== 'plantilla' ||
      !supabaseReady ||
      !hasLoadedRemoteRef.current
    ) {
      return;
    }
    const serialized = JSON.stringify(doc);
    if (serialized === lastRemoteTemplateJsonRef.current) {
      return;
    }
    scheduleDebouncedSave(
      'active_template',
      650,
      async () => {
        const res = await pushActiveTemplateToSupabase(supabaseConfig, doc);
        if (res.ok) {
          lastRemoteTemplateJsonRef.current = serialized;
          setTemplateSaveError(null);
          return { ok: true };
        }
        if (res.error) {
          setTemplateSaveError(res.error);
        }
        return {
          ok: false,
          error: res.error ?? 'No se pudo guardar la plantilla en Supabase.',
        };
      },
      {
        savingMsg: 'Guardando plantilla...',
        successMsg: 'Guardado correctamente',
      }
    );
  }, [doc, session, parsedRoute.kind, supabaseReady, supabaseConfig, scheduleDebouncedSave]);

  // Estado de navegación derivado directamente de la URL + refuerzo de rol
  const effectiveTab: WorkspaceTab = useMemo(() => {
    if (!session) return 'boletas';
    if (hasAdminAccess(session) && parsedRoute.kind === 'plantilla') {
      return 'editor';
    }
    if (isSuperAdminSession(session) && parsedRoute.kind === 'supabase') {
      return 'supabase';
    }
    if (hasAdminAccess(session) && parsedRoute.kind === 'changelog') {
      return 'changelog';
    }
    return 'boletas';
  }, [session, parsedRoute]);

  const schoolSection: WorkspaceSection = useMemo(() => {
    if (!session) return 'boletas';
    if (parsedRoute.kind === 'lapsos_historial') {
      return 'lapsos_historial';
    }
    if (session.role === 'extraacademica') {
      return parsedRoute.kind === 'extra_indicadores'
        ? 'extraacademica_indicadores'
        : 'extraacademica_evaluar';
    }
    switch (parsedRoute.kind) {
      case 'todas_boletas':
        return 'todas_boletas';
      case 'indicadores':
        return 'indicadores';
      case 'revision_indicadores':
        return hasAdminAccess(session) || session.role === 'supervisor'
          ? 'revision_indicadores'
          : 'boletas';
      case 'directora_maestras':
        return hasAdminAccess(session) ? 'plantel_maestras' : 'boletas';
      case 'importar_pdfs':
        return hasAdminAccess(session) ? 'importar_pdfs' : 'boletas';
      case 'instrumentos':
        return isSuperAdminSession(session) ? 'instrumentos_beta' : 'boletas';
      default:
        return 'boletas';
    }
  }, [session, parsedRoute]);

  const showBoletaHeaderEditor =
    session?.role !== 'extraacademica' &&
    parsedRoute.kind === 'boletas' &&
    parsedRoute.showHeaderPanel;
  const showTeacherProfileEditor =
    session?.role === 'teacher' &&
    parsedRoute.kind === 'boletas' &&
    parsedRoute.showTeacherProfilePanel;
  const selectedStudentId =
    parsedRoute.kind === 'boletas' ? parsedRoute.studentId : null;
  const routeGradeFilter: 'Todos' | GradoEscolar | null =
    parsedRoute.kind === 'boletas'
      ? parsedRoute.gradeFilter ??
        (parsedRoute.studentId ||
        parsedRoute.showHeaderPanel ||
        parsedRoute.showTeacherProfilePanel
          ? null
          : 'Todos')
      : null;
  const routeBankGrade: GradoEscolar | null =
    parsedRoute.kind === 'indicadores' ? parsedRoute.grado : null;
  const extraRouteGrado: GradoEscolar | null =
    parsedRoute.kind === 'extra_evaluar' ||
    parsedRoute.kind === 'extra_indicadores'
      ? parsedRoute.grado
      : null;
  const extraRouteStudentId: string | null = useMemo(() => {
    if (parsedRoute.kind !== 'extra_evaluar') return null;
    const param = new URLSearchParams(location.search).get('student');
    return param && param.trim() ? param.trim() : null;
  }, [parsedRoute.kind, location.search]);
  const revisionRouteGrado: GradoEscolar | null = useMemo(() => {
    if (parsedRoute.kind !== 'revision_indicadores') return null;
    const slug = new URLSearchParams(location.search)
      .get('grado')
      ?.trim()
      .toLowerCase();
    return slug ? SLUG_TO_GRADO[slug] ?? null : null;
  }, [parsedRoute.kind, location.search]);

  // Redirecciones automáticas según autenticación, rol y validez de ruta
  useEffect(() => {
    if (!session) {
      if (parsedRoute.kind !== 'login') {
        if (parsedRoute.kind === 'root') {
          navigate(APP_ROUTES.login, { replace: true });
        } else {
          const intended = `${location.pathname}${location.search}`;
          navigate(
            `${APP_ROUTES.login}?redirect=${encodeURIComponent(intended)}`,
            { replace: true }
          );
        }
      }
      return;
    }

    if (parsedRoute.kind === 'root' || parsedRoute.kind === 'login') {
      const redirectParam = new URLSearchParams(location.search).get('redirect');
      navigate(sanitizePostLoginRedirect(redirectParam, session), {
        replace: true,
      });
      return;
    }

    // Aislamiento estricto para profesores de extraacadémica (nunca ven boletas ni vistas de plantel, excepto Lapsos e Historial)
    if (session.role === 'extraacademica') {
      if (parsedRoute.kind === 'lapsos_historial') {
        return;
      }
      if (
        parsedRoute.kind !== 'extra_evaluar' &&
        parsedRoute.kind !== 'extra_indicadores'
      ) {
        navigate(APP_ROUTES.extraEvaluar, { replace: true });
        return;
      }
      if (parsedRoute.invalidSlug) {
        navigate(
          parsedRoute.kind === 'extra_indicadores'
            ? APP_ROUTES.extraIndicadores
            : APP_ROUTES.extraEvaluar,
          { replace: true }
        );
        return;
      }
      if (
        remoteBootReady &&
        parsedRoute.kind === 'extra_evaluar' &&
        extraRouteStudentId &&
        schoolState.estudiantes.length > 0
      ) {
        const targetStudent = schoolState.estudiantes.find(
          (e) => e.id === extraRouteStudentId
        );
        if (!targetStudent) {
          navigate(getExtraEvaluarRoute(parsedRoute.grado ?? undefined), {
            replace: true,
          });
        }
      }
      return;
    }

    if (
      parsedRoute.kind === 'extra_evaluar' ||
      parsedRoute.kind === 'extra_indicadores'
    ) {
      navigate(APP_ROUTES.boletas, { replace: true });
      return;
    }

    if (parsedRoute.kind === 'plantilla' && parsedRoute.isLegacyAlias) {
      navigate(APP_ROUTES.plantilla, { replace: true });
      return;
    }

    if (
      !hasAdminAccess(session) &&
      session.role !== 'supervisor' &&
      parsedRoute.kind === 'revision_indicadores'
    ) {
      navigate(APP_ROUTES.boletas, { replace: true });
      return;
    }

    if (
      !hasAdminAccess(session) &&
      (parsedRoute.kind === 'directora_maestras' ||
        parsedRoute.kind === 'importar_pdfs' ||
        parsedRoute.kind === 'plantilla' ||
        parsedRoute.kind === 'changelog')
    ) {
      navigate(APP_ROUTES.boletas, { replace: true });
      return;
    }

    if (
      !isSuperAdminSession(session) &&
      (parsedRoute.kind === 'instrumentos' || parsedRoute.kind === 'supabase')
    ) {
      navigate(APP_ROUTES.boletas, { replace: true });
      return;
    }

    if (
      hasAdminAccess(session) &&
      parsedRoute.kind === 'boletas' &&
      parsedRoute.showTeacherProfilePanel
    ) {
      navigate(APP_ROUTES.boletas, { replace: true });
      return;
    }

    if (
      parsedRoute.kind === 'indicadores' &&
      (parsedRoute.invalidSlug ||
        (parsedRoute.grado && !hasSessionGradeAccess(session, parsedRoute.grado)))
    ) {
      navigate(APP_ROUTES.indicadores, { replace: true });
      return;
    }

    if (
      parsedRoute.kind === 'boletas' &&
      parsedRoute.gradeFilter &&
      !hasSessionGradeAccess(session, parsedRoute.gradeFilter)
    ) {
      navigate(APP_ROUTES.boletas, { replace: true });
      return;
    }

    if (
      remoteBootReady &&
      parsedRoute.kind === 'boletas' &&
      parsedRoute.studentId &&
      schoolState.estudiantes.length > 0
    ) {
      const targetStudent = schoolState.estudiantes.find(
        (e) => e.id === parsedRoute.studentId
      );
      if (!targetStudent || !hasSessionGradeAccess(session, targetStudent.grado)) {
        navigate(APP_ROUTES.boletas, { replace: true });
      }
    }
  }, [
    session,
    parsedRoute,
    location.pathname,
    location.search,
    navigate,
    remoteBootReady,
    schoolState.estudiantes,
  ]);

  const gradeIndicatorsBank = useMemo<Record<GradoEscolar, IndicadorBase[]>>(() => {
    const result = {} as Record<GradoEscolar, IndicadorBase[]>;
    for (const grado of GRADOS_ESCOLARES) {
      const stored = schoolState.indicadoresBanco?.[grado];
      if (stored && stored.length > 0) {
        result[grado] = stored;
      } else {
        const seen = new Set<string>();
        const derived: IndicadorBase[] = [];
        for (const bol of schoolState.boletas) {
          if (bol.grado !== grado) continue;
          for (const ind of bol.indicadores) {
            const dedupeKey = `${ind.area.trim().toLowerCase()}::${ind.descripcion.trim().toLowerCase()}`;
            if (!seen.has(dedupeKey)) {
              seen.add(dedupeKey);
              derived.push({
                id: ind.id,
                area: ind.area,
                descripcion: ind.descripcion,
                vineta: normalizeIndicadorVineta(ind.vineta),
              });
            }
          }
        }
        result[grado] = derived;
      }
    }
    return result;
  }, [schoolState.indicadoresBanco, schoolState.boletas]);

  const teacherNotifications = useMemo<
    TeacherRecommendationNotification[]
  >(() => {
    if (!session) return [];
    const list: TeacherRecommendationNotification[] = [];

    if (session.role === 'teacher') {
      for (const grado of getSessionGrados(session)) {
        const items = gradeIndicatorsBank[grado] ?? [];
        items.forEach((item, idx) => {
          const recText = item.revisionSupervisor?.recomendacion?.trim();
          if (!recText) return;
          list.push({
            id: `grade_${grado}_${item.id}`,
            scope: 'grade',
            grado,
            indicatorId: item.id,
            indicatorNumber: idx + 1,
            area: item.area?.trim() || 'General',
            indicatorText: item.descripcion,
            recommendationText: recText,
            reviewerName: item.revisionSupervisor?.revisadoPorNombre,
            reviewerRole: item.revisionSupervisor?.revisadoPorRole,
            reviewedAt: item.revisionSupervisor?.revisadoAt,
          });
        });
      }
    } else if (
      session.role === 'extraacademica' &&
      session.materiaExtraacademica
    ) {
      const mat = session.materiaExtraacademica;
      const matBank = schoolState.extraacademicaIndicadoresBanco?.[mat] ?? {};
      for (const grado of GRADOS_ESCOLARES) {
        const items = matBank[grado] ?? [];
        items.forEach((item, idx) => {
          const recText = item.revisionSupervisor?.recomendacion?.trim();
          if (!recText) return;
          list.push({
            id: `extra_${mat}_${grado}_${item.id}`,
            scope: 'extra',
            grado,
            materia: mat,
            indicatorId: item.id,
            indicatorNumber: idx + 1,
            area: item.area?.trim() || mat,
            indicatorText: item.descripcion,
            recommendationText: recText,
            reviewerName: item.revisionSupervisor?.revisadoPorNombre,
            reviewerRole: item.revisionSupervisor?.revisadoPorRole,
            reviewedAt: item.revisionSupervisor?.revisadoAt,
          });
        });
      }
    } else if (hasAdminAccess(session) || session.role === 'supervisor') {
      for (const grado of GRADOS_ESCOLARES) {
        const gradeTeacherName =
          resolveActiveTeacherNameForGrade(schoolState.maestras, grado) ||
          undefined;
        const items = gradeIndicatorsBank[grado] ?? [];
        items.forEach((item, idx) => {
          const recText = item.revisionSupervisor?.recomendacion?.trim();
          if (!recText) return;
          list.push({
            id: `grade_${grado}_${item.id}`,
            scope: 'grade',
            grado,
            indicatorId: item.id,
            indicatorNumber: idx + 1,
            area: item.area?.trim() || 'General',
            indicatorText: item.descripcion,
            recommendationText: recText,
            teacherName: gradeTeacherName,
            reviewerName: item.revisionSupervisor?.revisadoPorNombre,
            reviewerRole: item.revisionSupervisor?.revisadoPorRole,
            reviewedAt: item.revisionSupervisor?.revisadoAt,
          });
        });
      }

      for (const mat of MATERIAS_EXTRAACADEMICAS) {
        const extraTeacherName =
          (schoolState.profesoresExtraacademica ?? [])
            .filter((p) => p.activa && p.materia === mat)
            .map((p) => p.nombre.trim())
            .filter(Boolean)
            .join(' / ') || undefined;
        const matBank = schoolState.extraacademicaIndicadoresBanco?.[mat] ?? {};
        for (const grado of GRADOS_ESCOLARES) {
          const items = matBank[grado] ?? [];
          items.forEach((item, idx) => {
            const recText = item.revisionSupervisor?.recomendacion?.trim();
            if (!recText) return;
            list.push({
              id: `extra_${mat}_${grado}_${item.id}`,
              scope: 'extra',
              grado,
              materia: mat,
              indicatorId: item.id,
              indicatorNumber: idx + 1,
              area: item.area?.trim() || mat,
              indicatorText: item.descripcion,
              recommendationText: recText,
              teacherName: extraTeacherName,
              reviewerName: item.revisionSupervisor?.revisadoPorNombre,
              reviewerRole: item.revisionSupervisor?.revisadoPorRole,
              reviewedAt: item.revisionSupervisor?.revisadoAt,
            });
          });
        }
      }
    }

    list.sort((a, b) => {
      const ta = a.reviewedAt ? Date.parse(a.reviewedAt) : 0;
      const tb = b.reviewedAt ? Date.parse(b.reviewedAt) : 0;
      if (Number.isFinite(tb) && Number.isFinite(ta) && tb !== ta) {
        return tb - ta;
      }
      return 0;
    });

    return list;
  }, [
    session,
    gradeIndicatorsBank,
    schoolState.maestras,
    schoolState.profesoresExtraacademica,
    schoolState.extraacademicaIndicadoresBanco,
  ]);

  const seenNotifStorageKey = session
    ? `boletazo_seen_rec_notifs_v1_${session.usuario}`
    : null;
  const [seenNotificationVersions, setSeenNotificationVersions] = useState<
    Record<string, string>
  >({});

  useEffect(() => {
    if (!seenNotifStorageKey || typeof window === 'undefined') {
      setSeenNotificationVersions({});
      return;
    }
    try {
      const raw = window.localStorage.getItem(seenNotifStorageKey);
      if (!raw) {
        setSeenNotificationVersions({});
        return;
      }
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        setSeenNotificationVersions(parsed as Record<string, string>);
      } else {
        setSeenNotificationVersions({});
      }
    } catch {
      setSeenNotificationVersions({});
    }
  }, [seenNotifStorageKey]);

  const persistSeenNotificationVersions = useCallback(
    (nextMap: Record<string, string>) => {
      setSeenNotificationVersions(nextMap);
      if (!seenNotifStorageKey || typeof window === 'undefined') return;
      try {
        window.localStorage.setItem(
          seenNotifStorageKey,
          JSON.stringify(nextMap)
        );
      } catch {
        // Ignore storage errors
      }
    },
    [seenNotifStorageKey]
  );

  const handleMarkNotificationSeen = useCallback(
    (notif: TeacherRecommendationNotification) => {
      const nextMap = {
        ...seenNotificationVersions,
        [notif.id]: getNotificationVersionKey(notif),
      };
      persistSeenNotificationVersions(nextMap);
    },
    [seenNotificationVersions, persistSeenNotificationVersions]
  );

  const handleMarkAllNotificationsSeen = useCallback(() => {
    const nextMap: Record<string, string> = {};
    for (const n of teacherNotifications) {
      nextMap[n.id] = getNotificationVersionKey(n);
    }
    persistSeenNotificationVersions(nextMap);
  }, [teacherNotifications, persistSeenNotificationVersions]);

  const applyDocWithHistory = useCallback(
    (updater: (prev: TemplateDocument) => TemplateDocument) => {
      setDoc((prev) => {
        const next = updater(prev);
        setHistoryPast((past) => [...past.slice(-29), cloneDoc(prev)]);
        setHistoryFuture([]);
        lastCommittedRef.current = next;
        return next;
      });
    },
    [setDoc]
  );

  const commitHistorySnapshot = useCallback(() => {
    setHistoryPast((past) => [...past.slice(-29), cloneDoc(lastCommittedRef.current)]);
    setHistoryFuture([]);
    lastCommittedRef.current = doc;
  }, [doc]);

  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setHistoryFuture((future) => [cloneDoc(doc), ...future.slice(0, 29)]);
      lastCommittedRef.current = previous;
      setDoc(previous);
      setSelectedId(null);
      setSelectedCell(null);
      return past.slice(0, -1);
    });
  }, [doc, setDoc]);

  const handleRedo = useCallback(() => {
    setHistoryFuture((future) => {
      if (future.length === 0) return future;
      const next = future[0];
      setHistoryPast((past) => [...past.slice(-29), cloneDoc(doc)]);
      lastCommittedRef.current = next;
      setDoc(next);
      setSelectedId(null);
      setSelectedCell(null);
      return future.slice(1);
    });
  }, [doc, setDoc]);

  const selectedElement = useMemo(
    () => doc.elements.find((el) => el.id === selectedId) ?? null,
    [doc.elements, selectedId]
  );

  const activeTextStyle: TextStyle | null = useMemo(() => {
    if (!selectedElement) return null;
    if (selectedElement.type === 'text') {
      return selectedElement.textStyle;
    }
    if (
      selectedElement.type === 'table' &&
      selectedCell &&
      selectedCell.elementId === selectedElement.id
    ) {
      return (
        selectedElement.cells[selectedCell.row]?.[selectedCell.col]?.textStyle ?? null
      );
    }
    return null;
  }, [selectedElement, selectedCell]);

  const activeFillColor: string | null = useMemo(() => {
    if (!selectedElement) return null;
    if (selectedElement.type === 'text') {
      return selectedElement.appearance.fillColor;
    }
    if (selectedElement.type === 'rect') {
      return selectedElement.fillColor;
    }
    if (
      selectedElement.type === 'table' &&
      selectedCell &&
      selectedCell.elementId === selectedElement.id
    ) {
      return (
        selectedElement.cells[selectedCell.row]?.[selectedCell.col]?.fillColor ?? null
      );
    }
    return null;
  }, [selectedElement, selectedCell]);

  const hasTextSelection = Boolean(activeTextStyle);

  // Datos de previsualización en el editor sincronizados con el primer alumno + directora general
  const editorSampleData = useMemo(() => {
    const firstEst = schoolState.estudiantes[0];
    const firstBol = firstEst
      ? schoolState.boletas.find((b) => b.estudianteId === firstEst.id)
      : undefined;
    if (firstEst && firstBol) {
      return {
        ...doc.sampleData,
        ...buildBoletaSampleMap(
          schoolState.configuracionPlantel,
          firstEst,
          buildBoletaWithExtraacademica(
            firstBol,
            schoolState.extraacademicaIndicadoresBanco,
            schoolState.extraacademicaEvaluaciones,
            schoolState.indicadoresOrdenPorGrado,
            schoolState.indicadoresOrdenPorEstudiante
          )
        ),
      };
    }
    return {
      ...doc.sampleData,
      plantel_nombre: schoolState.configuracionPlantel.nombrePlantel,
      plantel_codigo: schoolState.configuracionPlantel.codigoPlantel ?? 'PD-00130705',
      anio_escolar: schoolState.configuracionPlantel.anioEscolar,
      directora_nombre: schoolState.configuracionPlantel.nombreDirectora,
      directora_cargo: schoolState.configuracionPlantel.cargoDirectora,
    };
  }, [schoolState, doc.sampleData]);

  const handleUpdateElement = useCallback(
    (id: string, patch: Partial<CanvasElement>, recordHistory = true) => {
      const updater = (prev: TemplateDocument): TemplateDocument => ({
        ...prev,
        elements: prev.elements.map((el) => {
          if (el.id !== id) return el;
          let resolvedPatch = patch;
          if (el.type === 'table') {
            const tPatch = patch as Partial<TableElement>;
            const nextExtras: Partial<TableElement> = {};
            if (
              typeof tPatch.widthMm === 'number' &&
              tPatch.columnWidthsMm === undefined &&
              tPatch.cells === undefined
            ) {
              Object.assign(nextExtras, scaleTableWidthMm(el, tPatch.widthMm));
            }
            if (
              typeof tPatch.heightMm === 'number' &&
              tPatch.rowHeightsMm === undefined
            ) {
              Object.assign(nextExtras, scaleTableHeightMm(el, tPatch.heightMm));
            }
            if (Object.keys(nextExtras).length > 0) {
              resolvedPatch = { ...patch, ...nextExtras };
            }
          }
          return { ...el, ...resolvedPatch } as CanvasElement;
        }),
      });
      if (recordHistory) {
        applyDocWithHistory(updater);
      } else {
        setDoc(updater);
      }
    },
    [applyDocWithHistory, setDoc]
  );

  const handleDeleteElement = useCallback(
    (id: string) => {
      applyDocWithHistory((prev) => ({
        ...prev,
        elements: prev.elements.filter((el) => el.id !== id),
      }));
      if (selectedId === id) {
        setSelectedId(null);
        setSelectedCell(null);
      }
    },
    [applyDocWithHistory, selectedId]
  );

  // Atajos de teclado solo activos en el editor del Administrador
  useEffect(() => {
    if (effectiveTab !== 'editor' || !session) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (isEditingInput) return;
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        if (isEditingInput) return;
        e.preventDefault();
        handleRedo();
        return;
      }

      if (isEditingInput) return;

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault();
        handleDeleteElement(selectedId);
        return;
      }

      if (
        selectedElement &&
        !selectedElement.locked &&
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 0.5 : 1;
        const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
        const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
        handleUpdateElement(
          selectedElement.id,
          {
            xMm: Math.max(0, roundMm(selectedElement.xMm + dx)),
            yMm: Math.max(0, roundMm(selectedElement.yMm + dy)),
          },
          true
        );
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    effectiveTab,
    session,
    handleUndo,
    handleRedo,
    selectedId,
    selectedElement,
    handleDeleteElement,
    handleUpdateElement,
  ]);

  const buildAuditActor = useCallback(
    (detalle?: string): RegistroActualizacion | undefined => {
      if (!session) return undefined;
      return {
        nombre: session.displayName,
        usuario: session.usuario,
        role: session.role,
        updatedAt: new Date().toISOString(),
        ...(detalle ? { detalle } : {}),
      };
    },
    [session]
  );

  const pushLatestAuditoriaIfReady = useCallback(async () => {
    if (!supabaseReady) return;
    const latestAudit = schoolStateRef.current.auditoriaActualizaciones;
    if (!latestAudit) return;
    await pushAuditoriaActualizacionesToSupabase(supabaseConfig, latestAudit);
  }, [supabaseReady, supabaseConfig]);

  const pushLatestControlLapsosIfReady = useCallback(async () => {
    if (!supabaseReady) return;
    const latestControl = resolveControlPeriodosLapsos(schoolStateRef.current);
    await pushControlPeriodosLapsosToSupabase(supabaseConfig, latestControl);
  }, [supabaseReady, supabaseConfig]);

  // Cola serializada y coalescente por estudiante para evitar carreras al evaluar indicadores
  const enqueueStudentAndBoletaSave = useCallback(
    (studentId: string): Promise<{ ok: boolean; error?: string }> => {
      if (!supabaseReady) return Promise.resolve({ ok: true });
      if (studentBoletaInFlightRef.current.has(studentId)) {
        studentBoletaPendingRef.current.add(studentId);
        return (
          studentBoletaPromiseMapRef.current.get(studentId) ??
          Promise.resolve({ ok: true })
        );
      }

      studentBoletaInFlightRef.current.add(studentId);
      const promise = (async (): Promise<{ ok: boolean; error?: string }> => {
        let lastError: string | undefined;
        try {
          while (true) {
            studentBoletaPendingRef.current.delete(studentId);
            const latest = schoolStateRef.current;
            const student = latest.estudiantes.find((e) => e.id === studentId);
            const boleta = latest.boletas.find((b) => b.estudianteId === studentId);

            if (student && boleta) {
              const res = await pushEstudianteAndBoleta(
                supabaseConfig,
                student,
                boleta
              );
              if (!res.ok) {
                lastError =
                  res.error ??
                  'No se pudo guardar la evaluación del estudiante en Supabase.';
                setSupabaseSyncError(lastError);
              } else {
                lastError = undefined;
                setSupabaseSyncError(null);
                if (latest.auditoriaActualizaciones) {
                  await pushAuditoriaActualizacionesToSupabase(
                    supabaseConfig,
                    latest.auditoriaActualizaciones
                  );
                }
                await pushControlPeriodosLapsosToSupabase(
                  supabaseConfig,
                  resolveControlPeriodosLapsos(latest)
                );
              }
            } else if (student) {
              const res = await pushEstudiantesBatch(supabaseConfig, [student]);
              if (!res.ok) {
                lastError =
                  res.error ?? 'No se pudo guardar el estudiante en Supabase.';
                setSupabaseSyncError(lastError);
              } else {
                lastError = undefined;
                setSupabaseSyncError(null);
                if (latest.auditoriaActualizaciones) {
                  await pushAuditoriaActualizacionesToSupabase(
                    supabaseConfig,
                    latest.auditoriaActualizaciones
                  );
                }
                await pushControlPeriodosLapsosToSupabase(
                  supabaseConfig,
                  resolveControlPeriodosLapsos(latest)
                );
              }
            }

            if (!studentBoletaPendingRef.current.has(studentId)) {
              break;
            }
          }
          return lastError ? { ok: false, error: lastError } : { ok: true };
        } finally {
          studentBoletaInFlightRef.current.delete(studentId);
          studentBoletaPromiseMapRef.current.delete(studentId);
        }
      })();

      studentBoletaPromiseMapRef.current.set(studentId, promise);
      return promise;
    },
    [supabaseReady, supabaseConfig]
  );

  // Manejadores de datos escolares (con persistencia opcional a Supabase)
  const handleUpdatePlantel = (patch: Partial<ConfiguracionPlantel>) => {
    if (!hasAdminAccess(session)) return;
    const prev = schoolStateRef.current;
    const actor = buildAuditActor('Configuración del plantel');
    const nextPlantel: ConfiguracionPlantel = {
      ...prev.configuracionPlantel,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    const nextState: SchoolDatabaseState = {
      ...prev,
      configuracionPlantel: nextPlantel,
      ...(actor
        ? {
            auditoriaActualizaciones: {
              ...(prev.auditoriaActualizaciones ?? {}),
              plantel: actor,
            },
          }
        : {}),
    };
    schoolStateRef.current = nextState;
    setSchoolState(nextState);
    scheduleDebouncedSave(
      'plantel',
      380,
      async () => {
        if (!supabaseReady) return { ok: true };
        const latestPlantel = schoolStateRef.current.configuracionPlantel;
        const res = await pushConfiguracionPlantelStrict(
          supabaseConfig,
          latestPlantel
        );
        if (!res.ok) {
          const msg =
            res.error ??
            'No se pudo guardar la configuración del plantel en Supabase.';
          setSupabaseSyncError(msg);
          return { ok: false, error: msg };
        }
        await pushLatestAuditoriaIfReady();
        setSupabaseSyncError(null);
        return { ok: true };
      },
      { savingMsg: 'Guardando cambios...', successMsg: 'Guardado correctamente' }
    );
  };

  const handleSaveAdminUsername = async (
    rawUsuario: string
  ): Promise<{
    ok: boolean;
    savedUsuario?: string;
    verifiedInDb: boolean;
    missingColumn?: boolean;
    error?: string;
  }> => {
    if (!isSuperAdminSession(session)) {
      return {
        ok: false,
        verifiedInDb: false,
        error: 'Solo el Superadministrador puede editar su usuario de acceso.',
      };
    }

    const prev = schoolStateRef.current;
    const validation = validateAdminUsername(
      rawUsuario,
      prev.maestras,
      prev.profesoresExtraacademica ?? [],
      prev.supervisores ?? [],
      prev.administradores ?? []
    );
    if (!validation.valid) {
      return {
        ok: false,
        verifiedInDb: false,
        error: validation.error,
      };
    }

    const nextPlantel: ConfiguracionPlantel = {
      ...prev.configuracionPlantel,
      usuarioAdmin: validation.normalized,
      updatedAt: new Date().toISOString(),
    };
    const nextState: SchoolDatabaseState = {
      ...prev,
      configuracionPlantel: nextPlantel,
    };
    schoolStateRef.current = nextState;
    setSchoolState(nextState);
    setSession((cur) =>
      cur && isSuperAdminSession(cur)
        ? { ...cur, usuario: validation.normalized }
        : cur
    );

    return runTrackedSave(
      async () => {
        if (!supabaseReady) {
          return {
            ok: true,
            savedUsuario: validation.normalized,
            verifiedInDb: false,
          };
        }

        const pushRes = await pushConfiguracionPlantelStrict(
          supabaseConfig,
          nextPlantel
        );
        if (pushRes.missingAdminUserColumn) {
          return {
            ok: false,
            savedUsuario: validation.normalized,
            verifiedInDb: false,
            missingColumn: true,
            error:
              'La columna usuario_admin aún no existe en la tabla configuracion_plantel de Supabase.',
          };
        }
        if (!pushRes.ok) {
          return {
            ok: false,
            savedUsuario: validation.normalized,
            verifiedInDb: false,
            error:
              pushRes.error ??
              'No se pudo guardar el usuario administrador en Supabase.',
          };
        }

        const verifyRes = await verifyAdminUsernameInSupabase(
          supabaseConfig,
          validation.normalized
        );
        if (!verifyRes.ok) {
          return {
            ok: false,
            savedUsuario: validation.normalized,
            verifiedInDb: false,
            missingColumn: verifyRes.missingColumn,
            error:
              verifyRes.error ??
              'Se guardó el registro, pero no se pudo confirmar en Supabase.',
          };
        }

        setSupabaseSyncError(null);
        return {
          ok: true,
          savedUsuario: verifyRes.dbUsuarioAdmin ?? validation.normalized,
          verifiedInDb: true,
        };
      },
      (res) => res.ok,
      {
        savingMsg: 'Guardando usuario administrador...',
        successMsg: 'Guardado correctamente',
        getError: (res) => res.error,
      }
    );
  };

  const handleVerifyAdminInDb = async (): Promise<{
    ok: boolean;
    existsInDb: boolean;
    dbUsuarioAdmin?: string;
    matchesExpected: boolean;
    missingColumn?: boolean;
    notConnected?: boolean;
    error?: string;
  }> => {
    if (!supabaseReady) {
      return {
        ok: false,
        existsInDb: false,
        matchesExpected: false,
        notConnected: true,
        error: 'Supabase no está conectado en esta sesión (solo guardado local).',
      };
    }

    const currentAdmin =
      normalizeAdminUsername(
        schoolStateRef.current.configuracionPlantel.usuarioAdmin ?? ''
      ) || DEFAULT_ADMIN_USERNAME;

    let verifyRes = await verifyAdminUsernameInSupabase(
      supabaseConfig,
      currentAdmin
    );

    if (!verifyRes.existsInDb && !verifyRes.missingColumn) {
      const seedRes = await pushConfiguracionPlantelStrict(
        supabaseConfig,
        {
          ...schoolStateRef.current.configuracionPlantel,
          usuarioAdmin: currentAdmin,
        }
      );
      if (seedRes.missingAdminUserColumn) {
        return {
          ok: false,
          existsInDb: false,
          matchesExpected: false,
          missingColumn: true,
          error:
            'La columna usuario_admin aún no existe en la tabla configuracion_plantel de Supabase.',
        };
      }
      if (seedRes.ok) {
        verifyRes = await verifyAdminUsernameInSupabase(
          supabaseConfig,
          currentAdmin
        );
      }
    }

    return verifyRes;
  };

  const handleSaveMaestra = async (
    maestra: Maestra
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!hasAdminAccess(session)) {
      return { ok: false, error: 'Solo Superadministrador o Administrador puede modificar maestras.' };
    }
    const prev = schoolStateRef.current;
    const validation = validateTeacherUsername(
      maestra.usuario,
      prev.maestras,
      maestra.id,
      prev.configuracionPlantel.usuarioAdmin,
      prev.profesoresExtraacademica ?? [],
      prev.supervisores ?? [],
      prev.administradores ?? []
    );
    if (!validation.valid) {
      return { ok: false, error: validation.error };
    }

    const normalizedMaestra: Maestra = {
      ...maestra,
      nombre: maestra.nombre.trim(),
      usuario: validation.normalized,
      grados: parseGradosField(maestra.grados, maestra.grado),
    };

    const existingMaestra = prev.maestras.find(
      (m) => m.id === normalizedMaestra.id
    );
    const affectedGrades = new Set<GradoEscolar>([
      ...getMaestraGrados(normalizedMaestra),
      ...(existingMaestra ? getMaestraGrados(existingMaestra) : []),
    ]);

    const actor = buildAuditActor(
      existingMaestra
        ? 'Perfil docente actualizado'
        : 'Perfil docente creado'
    );
    const exists = Boolean(existingMaestra);
    const nextList = (
      exists
        ? prev.maestras.map((m) =>
            m.id === normalizedMaestra.id ? normalizedMaestra : m
          )
        : [...prev.maestras, normalizedMaestra]
    ).sort(compareMaestrasByGrado);

    const { nextState, touchedActiveBoletas } = syncTeacherNamesAcrossOpenLapsos(
      {
        ...prev,
        maestras: nextList,
        ...(actor
          ? {
              auditoriaActualizaciones: {
                ...(prev.auditoriaActualizaciones ?? {}),
                maestras: {
                  ...(prev.auditoriaActualizaciones?.maestras ?? {}),
                  [normalizedMaestra.id]: actor,
                },
              },
            }
          : {}),
      },
      affectedGrades,
      true
    );
    schoolStateRef.current = nextState;
    setSchoolState(nextState);

    return runTrackedSave(
      async (): Promise<{ ok: boolean; error?: string }> => {
        if (!supabaseReady) return { ok: true };
        const res = await pushMaestra(supabaseConfig, normalizedMaestra);
        if (!res.ok) {
          return {
            ok: false,
            error:
              res.error ??
              'No se pudo guardar la maestra en Supabase. Verifica que el usuario no esté repetido.',
          };
        }
        if (touchedActiveBoletas.length > 0) {
          const bRes = await pushBoletasBatch(
            supabaseConfig,
            touchedActiveBoletas,
            undefined,
            nextState.estudiantes
          );
          if (!bRes.ok) {
            return {
              ok: false,
              error:
                bRes.error ??
                'Se guardó la maestra, pero no se pudieron actualizar las boletas en Supabase.',
            };
          }
        }
        await pushLatestAuditoriaIfReady();
        await pushLatestControlLapsosIfReady();
        return { ok: true };
      },
      (res) => res.ok,
      {
        savingMsg: 'Guardando maestra...',
        successMsg: 'Guardado correctamente',
        getError: (res) => res.error,
      }
    );
  };

  const handleVerifyAndRepairTeachersInDb = async (): Promise<{
    ok: boolean;
    repairedUsersCount: number;
    activatedCount: number;
    createdFromBoletasCount: number;
    totalMaestras: number;
    error?: string;
  }> => {
    if (!hasAdminAccess(session)) {
      return {
        ok: false,
        repairedUsersCount: 0,
        activatedCount: 0,
        createdFromBoletasCount: 0,
        totalMaestras: schoolState.maestras.length,
        error: 'Solo Superadministrador o Administrador puede verificar y reparar la base de datos.',
      };
    }

    let baseState = schoolStateRef.current;
    if (supabaseReady) {
      const remoteRes = await fetchSchoolStateFromSupabase(
        supabaseConfig,
        starterTemplates[0]
      );
      if (remoteRes.ok && remoteRes.state) {
        const remoteIds = new Set(remoteRes.state.maestras.map((m) => m.id));
        const localOnlyMaestras = schoolStateRef.current.maestras.filter(
          (m) => !remoteIds.has(m.id)
        );
        baseState = {
          ...remoteRes.state,
          maestras: [...remoteRes.state.maestras, ...localOnlyMaestras],
          instrumentosEvaluacion:
            remoteRes.state.instrumentosEvaluacion !== undefined
              ? remoteRes.state.instrumentosEvaluacion
              : schoolStateRef.current.instrumentosEvaluacion ?? [],
        };
      }
    }

    const result = reconcileAndRepairMaestras(
      baseState.maestras,
      baseState.boletas,
      baseState.estudiantes,
      baseState.configuracionPlantel.usuarioAdmin
    );

    const nextState: SchoolDatabaseState = {
      ...schoolStateRef.current,
      ...baseState,
      instrumentosEvaluacion:
        baseState.instrumentosEvaluacion ??
        schoolStateRef.current.instrumentosEvaluacion ??
        [],
      maestras: result.maestras,
    };
    schoolStateRef.current = nextState;
    setSchoolState(nextState);

    if (supabaseReady) {
      const toPush =
        result.touchedMaestras.length > 0
          ? result.touchedMaestras
          : result.maestras;
      const pushRes = await pushMaestrasBatch(supabaseConfig, toPush);
      if (!pushRes.ok) {
        return {
          ok: false,
          repairedUsersCount: result.repairedUsersCount,
          activatedCount: result.activatedCount,
          createdFromBoletasCount: result.createdFromBoletasCount,
          totalMaestras: result.maestras.length,
          error:
            pushRes.error ??
            'Se repararon localmente, pero ocurrió un error al sincronizar con Supabase.',
        };
      }
    }

    return {
      ok: true,
      repairedUsersCount: result.repairedUsersCount,
      activatedCount: result.activatedCount,
      createdFromBoletasCount: result.createdFromBoletasCount,
      totalMaestras: result.maestras.length,
    };
  };

  const handleDeleteMaestra = (id: string) => {
    if (!hasAdminAccess(session)) return;
    const prev = schoolStateRef.current;
    const targetMaestra = prev.maestras.find((m) => m.id === id);
    const affectedGrades = targetMaestra
      ? new Set<GradoEscolar>(getMaestraGrados(targetMaestra))
      : undefined;
    const { nextState, touchedActiveBoletas } = syncTeacherNamesAcrossOpenLapsos(
      {
        ...prev,
        maestras: prev.maestras.filter((m) => m.id !== id),
      },
      affectedGrades,
      true
    );
    schoolStateRef.current = nextState;
    setSchoolState(nextState);
    void runTrackedSave(
      async () => {
        if (!supabaseReady) return { ok: true };
        const res = await removeMaestraFromSupabase(supabaseConfig, id);
        if (!res.ok) {
          const msg = res.error ?? 'No se pudo eliminar la maestra en Supabase.';
          setSupabaseSyncError(msg);
          return { ok: false, error: msg };
        }
        if (touchedActiveBoletas.length > 0) {
          await pushBoletasBatch(
            supabaseConfig,
            touchedActiveBoletas,
            undefined,
            nextState.estudiantes
          );
        }
        await pushLatestControlLapsosIfReady();
        setSupabaseSyncError(null);
        return { ok: true };
      },
      (res) => res.ok,
      {
        savingMsg: 'Eliminando maestra...',
        successMsg: 'Guardado correctamente',
        getError: (res) => res.error,
      }
    );
  };

  const handleSaveProfesorExtra = async (
    profesor: ProfesorExtraacademica
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!hasAdminAccess(session)) {
      return {
        ok: false,
        error: 'Solo Superadministrador o Administrador puede gestionar profesores de extraacadémica.',
      };
    }
    const prev = schoolStateRef.current;
    const existingList = prev.profesoresExtraacademica ?? [];
    const validation = validateExtraTeacherUsername(
      profesor.usuario,
      existingList,
      prev.maestras,
      profesor.id,
      prev.configuracionPlantel.usuarioAdmin,
      prev.supervisores ?? [],
      prev.administradores ?? []
    );
    if (!validation.valid) {
      return { ok: false, error: validation.error };
    }

    const cleanMateria: MateriaExtraacademica = isMateriaExtraacademica(
      profesor.materia
    )
      ? profesor.materia
      : 'Robótica';

    const normalizedProf: ProfesorExtraacademica = {
      ...profesor,
      nombre: profesor.nombre.trim(),
      materia: cleanMateria,
      usuario: validation.normalized,
    };

    const exists = existingList.some((p) => p.id === normalizedProf.id);
    const actor = buildAuditActor(
      exists ? 'Perfil extraacadémica actualizado' : 'Perfil extraacadémica creado'
    );
    const nextList = (
      exists
        ? existingList.map((p) =>
            p.id === normalizedProf.id ? normalizedProf : p
          )
        : [...existingList, normalizedProf]
    ).sort(compareProfesoresExtraacademica);

    const nextState: SchoolDatabaseState = {
      ...prev,
      profesoresExtraacademica: nextList,
      ...(actor
        ? {
            auditoriaActualizaciones: {
              ...(prev.auditoriaActualizaciones ?? {}),
              profesoresExtra: {
                ...(prev.auditoriaActualizaciones?.profesoresExtra ?? {}),
                [normalizedProf.id]: actor,
              },
            },
          }
        : {}),
    };
    schoolStateRef.current = nextState;
    setSchoolState(nextState);

    return runTrackedSave(
      async (): Promise<{ ok: boolean; error?: string }> => {
        if (!supabaseReady) return { ok: true };
        const res = await pushProfesoresExtraacademicaToSupabase(
          supabaseConfig,
          nextList
        );
        if (!res.ok) {
          return {
            ok: false,
            error:
              res.error ??
              'No se pudo guardar el profesor de extraacadémica en Supabase.',
          };
        }
        await pushLatestAuditoriaIfReady();
        setSupabaseSyncError(null);
        return { ok: true };
      },
      (res) => res.ok,
      {
        savingMsg: 'Guardando profesor...',
        successMsg: 'Guardado correctamente',
        getError: (res) => res.error,
      }
    );
  };

  const handleDeleteProfesorExtra = (id: string) => {
    if (!hasAdminAccess(session)) return;
    const prev = schoolStateRef.current;
    const nextList = (prev.profesoresExtraacademica ?? []).filter(
      (p) => p.id !== id
    );
    const nextState: SchoolDatabaseState = {
      ...prev,
      profesoresExtraacademica: nextList,
    };
    schoolStateRef.current = nextState;
    setSchoolState(nextState);
    void runTrackedSave(
      async () => {
        if (!supabaseReady) return { ok: true };
        const res = await pushProfesoresExtraacademicaToSupabase(
          supabaseConfig,
          nextList
        );
        if (!res.ok) {
          const msg =
            res.error ??
            'No se pudo eliminar el profesor de extraacadémica en Supabase.';
          setSupabaseSyncError(msg);
          return { ok: false, error: msg };
        }
        setSupabaseSyncError(null);
        return { ok: true };
      },
      (res) => res.ok,
      {
        savingMsg: 'Eliminando profesor...',
        successMsg: 'Guardado correctamente',
        getError: (res) => res.error,
      }
    );
  };

  const handleSaveSupervisor = async (
    supervisor: Supervisor
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!hasAdminAccess(session)) {
      return {
        ok: false,
        error: 'Solo Superadministrador o Administrador puede gestionar supervisores.',
      };
    }
    const prev = schoolStateRef.current;
    const existingList = prev.supervisores ?? [];
    const validation = validateSupervisorUsername(
      supervisor.usuario,
      existingList,
      prev.maestras,
      prev.profesoresExtraacademica ?? [],
      supervisor.id,
      prev.configuracionPlantel.usuarioAdmin,
      prev.administradores ?? []
    );
    if (!validation.valid) {
      return { ok: false, error: validation.error };
    }

    const normalizedSup: Supervisor = {
      ...supervisor,
      nombre: supervisor.nombre.trim(),
      usuario: validation.normalized,
    };

    const exists = existingList.some((s) => s.id === normalizedSup.id);
    const actor = buildAuditActor(
      exists ? 'Perfil supervisor actualizado' : 'Perfil supervisor creado'
    );
    const nextList = (
      exists
        ? existingList.map((s) =>
            s.id === normalizedSup.id ? normalizedSup : s
          )
        : [...existingList, normalizedSup]
    ).sort(compareSupervisores);

    const nextState: SchoolDatabaseState = {
      ...prev,
      supervisores: nextList,
      ...(actor
        ? {
            auditoriaActualizaciones: {
              ...(prev.auditoriaActualizaciones ?? {}),
              supervisores: {
                ...(prev.auditoriaActualizaciones?.supervisores ?? {}),
                [normalizedSup.id]: actor,
              },
            },
          }
        : {}),
    };
    schoolStateRef.current = nextState;
    setSchoolState(nextState);

    return runTrackedSave(
      async (): Promise<{ ok: boolean; error?: string }> => {
        if (!supabaseReady) return { ok: true };
        const res = await pushSupervisoresToSupabase(supabaseConfig, nextList);
        if (!res.ok) {
          return {
            ok: false,
            error:
              res.error ??
              'No se pudo guardar el supervisor en Supabase.',
          };
        }
        await pushLatestAuditoriaIfReady();
        setSupabaseSyncError(null);
        return { ok: true };
      },
      (res) => res.ok,
      {
        savingMsg: 'Guardando supervisor...',
        successMsg: 'Guardado correctamente',
        getError: (res) => res.error,
      }
    );
  };

  const handleDeleteSupervisor = (id: string) => {
    if (!hasAdminAccess(session)) return;
    const prev = schoolStateRef.current;
    const nextList = (prev.supervisores ?? []).filter((s) => s.id !== id);
    const nextState: SchoolDatabaseState = {
      ...prev,
      supervisores: nextList,
    };
    schoolStateRef.current = nextState;
    setSchoolState(nextState);
    void runTrackedSave(
      async () => {
        if (!supabaseReady) return { ok: true };
        const res = await pushSupervisoresToSupabase(supabaseConfig, nextList);
        if (!res.ok) {
          const msg =
            res.error ?? 'No se pudo eliminar el supervisor en Supabase.';
          setSupabaseSyncError(msg);
          return { ok: false, error: msg };
        }
        setSupabaseSyncError(null);
        return { ok: true };
      },
      (res) => res.ok,
      {
        savingMsg: 'Eliminando supervisor...',
        successMsg: 'Guardado correctamente',
        getError: (res) => res.error,
      }
    );
  };

  const handleSaveAdministrador = async (
    administrador: Administrador
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!isSuperAdminSession(session)) {
      return {
        ok: false,
        error: 'Solo el Superadministrador puede gestionar administradores.',
      };
    }
    const prev = schoolStateRef.current;
    const existingList = prev.administradores ?? [];
    const validation = validateAdministradorUsername(
      administrador.usuario,
      existingList,
      prev.maestras,
      prev.profesoresExtraacademica ?? [],
      prev.supervisores ?? [],
      administrador.id,
      prev.configuracionPlantel.usuarioAdmin
    );
    if (!validation.valid) {
      return { ok: false, error: validation.error };
    }

    const normalizedAdm: Administrador = {
      ...administrador,
      nombre: administrador.nombre.trim(),
      usuario: validation.normalized,
    };

    const exists = existingList.some((a) => a.id === normalizedAdm.id);
    const actor = buildAuditActor(
      exists ? 'Perfil administrador actualizado' : 'Perfil administrador creado'
    );
    const nextList = (
      exists
        ? existingList.map((a) =>
            a.id === normalizedAdm.id ? normalizedAdm : a
          )
        : [...existingList, normalizedAdm]
    ).sort(compareAdministradores);

    const nextState: SchoolDatabaseState = {
      ...prev,
      administradores: nextList,
      ...(actor
        ? {
            auditoriaActualizaciones: {
              ...(prev.auditoriaActualizaciones ?? {}),
              administradores: {
                ...(prev.auditoriaActualizaciones?.administradores ?? {}),
                [normalizedAdm.id]: actor,
              },
            },
          }
        : {}),
    };
    schoolStateRef.current = nextState;
    setSchoolState(nextState);

    return runTrackedSave(
      async (): Promise<{ ok: boolean; error?: string }> => {
        if (!supabaseReady) return { ok: true };
        const res = await pushAdministradoresToSupabase(supabaseConfig, nextList);
        if (!res.ok) {
          return {
            ok: false,
            error:
              res.error ??
              'No se pudo guardar el administrador en Supabase.',
          };
        }
        await pushLatestAuditoriaIfReady();
        setSupabaseSyncError(null);
        return { ok: true };
      },
      (res) => res.ok,
      {
        savingMsg: 'Guardando administrador...',
        successMsg: 'Guardado correctamente',
        getError: (res) => res.error,
      }
    );
  };

  const handleDeleteAdministrador = (id: string) => {
    if (!isSuperAdminSession(session)) return;
    const prev = schoolStateRef.current;
    const nextList = (prev.administradores ?? []).filter((a) => a.id !== id);
    const nextState: SchoolDatabaseState = {
      ...prev,
      administradores: nextList,
    };
    schoolStateRef.current = nextState;
    setSchoolState(nextState);
    void runTrackedSave(
      async () => {
        if (!supabaseReady) return { ok: true };
        const res = await pushAdministradoresToSupabase(supabaseConfig, nextList);
        if (!res.ok) {
          const msg =
            res.error ?? 'No se pudo eliminar el administrador en Supabase.';
          setSupabaseSyncError(msg);
          return { ok: false, error: msg };
        }
        setSupabaseSyncError(null);
        return { ok: true };
      },
      (res) => res.ok,
      {
        savingMsg: 'Eliminando administrador...',
        successMsg: 'Guardado correctamente',
        getError: (res) => res.error,
      }
    );
  };

  const stampBankWithAudit = (
    prevList: IndicadorBase[],
    nextList: IndicadorBase[],
    existingIndAudit: Record<string, RegistroActualizacion>
  ): {
    stampedList: IndicadorBase[];
    nextIndAudit: Record<string, RegistroActualizacion>;
  } => {
    const prevById = new Map(prevList.map((item) => [item.id, item]));
    const nextIndAudit = { ...existingIndAudit };
    const stampedList = nextList.map((base) => {
      const prevItem = prevById.get(base.id);
      const cleanIds = normalizeEstudianteIds(base.estudianteIds);
      const prevIds = prevItem
        ? normalizeEstudianteIds(prevItem.estudianteIds)
        : undefined;
      const changedParts: string[] = [];
      if (!prevItem) {
        changedParts.push('Indicador creado');
      } else {
        if (prevItem.area.trim() !== base.area.trim()) changedParts.push('Área');
        if (prevItem.descripcion.trim() !== base.descripcion.trim()) {
          changedParts.push('Texto');
        }
        if (
          normalizeIndicadorVineta(prevItem.vineta) !==
          normalizeIndicadorVineta(base.vineta)
        ) {
          changedParts.push('Viñeta');
        }
        const idsKeyNext = JSON.stringify(cleanIds ?? null);
        const idsKeyPrev = JSON.stringify(prevIds ?? null);
        if (idsKeyNext !== idsKeyPrev) {
          changedParts.push('Estudiantes asignados');
        }
      }
      const preservedAudit =
        prevItem?.actualizadoPor ??
        base.actualizadoPor ??
        existingIndAudit[base.id];
      const finalAudit =
        changedParts.length > 0
          ? buildAuditActor(
              !prevItem
                ? 'Indicador creado'
                : `Editado: ${changedParts.join(', ')}`
            ) ?? preservedAudit
          : preservedAudit;
      if (finalAudit) {
        nextIndAudit[base.id] = finalAudit;
      }
      const preservedRevision =
        base.revisionSupervisor ?? prevItem?.revisionSupervisor;
      return {
        id: base.id,
        area: base.area,
        descripcion: base.descripcion,
        vineta: base.vineta,
        ...(cleanIds !== undefined ? { estudianteIds: cleanIds } : {}),
        ...(preservedRevision ? { revisionSupervisor: preservedRevision } : {}),
        ...(finalAudit ? { actualizadoPor: finalAudit } : {}),
      };
    });
    return { stampedList, nextIndAudit };
  };

  const handleSaveExtraIndicatorsBank = async (
    materia: MateriaExtraacademica,
    grado: GradoEscolar,
    nextBank: IndicadorBase[]
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!session) {
      return { ok: false, error: 'Sesión requerida.' };
    }
    if (
      !hasAdminAccess(session) &&
      session.role !== 'supervisor' &&
      (session.role !== 'extraacademica' ||
        session.materiaExtraacademica !== materia)
    ) {
      return {
        ok: false,
        error: 'Sin permisos para editar indicadores de esta área extraacadémica.',
      };
    }

    const prev = schoolStateRef.current;
    if (isStateReadOnlyForSession(prev)) {
      return {
        ok: false,
        error: 'Este lapso está cerrado. Solo el Administrador puede realizar cambios.',
      };
    }
    const prevAll = prev.extraacademicaIndicadoresBanco ?? {};
    const prevList = prevAll[materia]?.[grado] ?? [];
    const mappedWithMateria: IndicadorBase[] = nextBank.map((base) => ({
      ...base,
      area: materia,
    }));
    const { stampedList: normalizedBank, nextIndAudit } = stampBankWithAudit(
      prevList,
      mappedWithMateria,
      prev.auditoriaActualizaciones?.indicadoresBanco ?? {}
    );

    const nextBanco: ExtraacademicaIndicadoresBanco = {
      ...prevAll,
      [materia]: {
        ...(prevAll[materia] ?? {}),
        [grado]: normalizedBank,
      },
    };

    const nextState = syncActiveLapsoSnapshotState({
      ...prev,
      extraacademicaIndicadoresBanco: nextBanco,
      auditoriaActualizaciones: {
        ...(prev.auditoriaActualizaciones ?? {}),
        indicadoresBanco: nextIndAudit,
      },
    });
    schoolStateRef.current = nextState;
    setSchoolState(nextState);

    return runTrackedSave(
      async (): Promise<{ ok: boolean; error?: string }> => {
        if (!supabaseReady) return { ok: true };
        const res = await pushExtraacademicaIndicadoresToSupabase(
          supabaseConfig,
          nextBanco
        );
        if (!res.ok) {
          const msg =
            res.error ??
            'No se pudieron guardar los indicadores extraacadémicos en Supabase.';
          setSupabaseSyncError(msg);
          return { ok: false, error: msg };
        }
        await pushLatestAuditoriaIfReady();
        await pushLatestControlLapsosIfReady();
        setSupabaseSyncError(null);
        return { ok: true };
      },
      (res) => res.ok,
      {
        savingMsg: 'Guardando indicadores...',
        successMsg: 'Guardado correctamente',
        getError: (res) => res.error,
      }
    );
  };

  const handleAddExtraIndicatorToGrades = (
    materia: MateriaExtraacademica,
    targetGrados: GradoEscolar[],
    indicator: Omit<IndicadorBase, 'id'>
  ): {
    ok: boolean;
    duplicates?: Array<{ grado: GradoEscolar; existing: IndicadorBase }>;
  } => {
    if (!session) return { ok: false };
    if (
      !hasAdminAccess(session) &&
      session.role !== 'supervisor' &&
      (session.role !== 'extraacademica' ||
        session.materiaExtraacademica !== materia)
    ) {
      return { ok: false };
    }

    const allowedGrados = Array.from(new Set(targetGrados));
    if (allowedGrados.length === 0) return { ok: false };

    const cleanDesc = indicator.descripcion.trim();
    const cleanVineta = normalizeIndicadorVineta(indicator.vineta);
    const scopedStudentIds =
      allowedGrados.length === 1
        ? normalizeEstudianteIds(indicator.estudianteIds)
        : undefined;
    if (!cleanDesc) return { ok: false };

    const normDesc = cleanDesc.replace(/\s+/g, ' ').toLowerCase();
    const prev = schoolStateRef.current;
    if (isStateReadOnlyForSession(prev)) return { ok: false };
    const prevAll = prev.extraacademicaIndicadoresBanco ?? {};
    const prevMateriaMap = prevAll[materia] ?? {};

    const duplicates: Array<{ grado: GradoEscolar; existing: IndicadorBase }> =
      [];
    for (const grado of allowedGrados) {
      const existingMatch = (prevMateriaMap[grado] ?? []).find(
        (item) =>
          item.descripcion.trim().replace(/\s+/g, ' ').toLowerCase() === normDesc
      );
      if (existingMatch) {
        duplicates.push({ grado, existing: existingMatch });
      }
    }
    if (duplicates.length > 0) {
      return { ok: false, duplicates };
    }

    const actor = buildAuditActor('Indicador creado');
    const nextIndAudit = { ...(prev.auditoriaActualizaciones?.indicadoresBanco ?? {}) };
    const nextMateriaMap: Partial<Record<GradoEscolar, IndicadorBase[]>> = {
      ...prevMateriaMap,
    };
    allowedGrados.forEach((grado, idx) => {
      const currentList = prevMateriaMap[grado] ?? [];
      const newItem: IndicadorBase = {
        id: `ind_extra_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        area: materia,
        descripcion: cleanDesc,
        vineta: cleanVineta,
        ...(scopedStudentIds !== undefined
          ? { estudianteIds: scopedStudentIds }
          : {}),
        ...(actor ? { actualizadoPor: actor } : {}),
      };
      if (actor) {
        nextIndAudit[newItem.id] = actor;
      }
      nextMateriaMap[grado] = [...currentList, newItem];
    });

    const nextBanco: ExtraacademicaIndicadoresBanco = {
      ...prevAll,
      [materia]: nextMateriaMap,
    };

    const nextState = syncActiveLapsoSnapshotState({
      ...prev,
      extraacademicaIndicadoresBanco: nextBanco,
      auditoriaActualizaciones: {
        ...(prev.auditoriaActualizaciones ?? {}),
        indicadoresBanco: nextIndAudit,
      },
    });
    schoolStateRef.current = nextState;
    setSchoolState(nextState);

    void runTrackedSave(
      async () => {
        if (!supabaseReady) return { ok: true };
        const res = await pushExtraacademicaIndicadoresToSupabase(
          supabaseConfig,
          nextBanco
        );
        if (!res.ok) {
          const msg =
            res.error ??
            'No se pudieron guardar los indicadores extraacadémicos en Supabase.';
          setSupabaseSyncError(msg);
          return { ok: false, error: msg };
        }
        await pushLatestAuditoriaIfReady();
        await pushLatestControlLapsosIfReady();
        setSupabaseSyncError(null);
        return { ok: true };
      },
      (res) => res.ok,
      {
        savingMsg: 'Guardando indicador...',
        successMsg: 'Guardado correctamente',
        getError: (res) => res.error,
      }
    );
    return { ok: true };
  };

  const handleUpdateExtraIndicatorAcrossGrades = async (params: {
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
  }): Promise<{
    ok: boolean;
    error?: string;
    updatedCount?: number;
    createdCount?: number;
    skippedGrades?: GradoEscolar[];
  }> => {
    const {
      materia,
      sourceGrado,
      sourceItemId,
      originalDescripcion,
      targetGrados,
      nextArea,
      nextDescripcion,
      nextVineta,
      sourceGradeEstudianteIds,
      hasSourceScopeOverride,
      createIfMissing = false,
    } = params;

    if (!session) {
      return { ok: false, error: 'Sesión requerida.' };
    }
    if (
      !hasAdminAccess(session) &&
      session.role !== 'supervisor' &&
      (session.role !== 'extraacademica' ||
        session.materiaExtraacademica !== materia)
    ) {
      return {
        ok: false,
        error: 'Sin permisos para editar indicadores de esta área extraacadémica.',
      };
    }

    const allowedGrados = Array.from(new Set(targetGrados));
    if (allowedGrados.length === 0) {
      return { ok: false, error: 'Selecciona al menos un grado.' };
    }

    const cleanArea = nextArea.trim() || materia;
    const cleanDesc = nextDescripcion.trim();
    if (!cleanDesc) {
      return { ok: false, error: 'La descripción no puede quedar vacía.' };
    }
    const cleanVineta = normalizeIndicadorVineta(nextVineta);
    const normOrigDesc = originalDescripcion.trim().replace(/\s+/g, ' ').toLowerCase();
    const normNewDesc = cleanDesc.replace(/\s+/g, ' ').toLowerCase();

    const prev = schoolStateRef.current;
    if (isStateReadOnlyForSession(prev)) {
      return {
        ok: false,
        error: 'Este lapso está cerrado. Solo el Administrador puede realizar cambios.',
      };
    }
    const prevAll = prev.extraacademicaIndicadoresBanco ?? {};
    const prevMateriaMap = prevAll[materia] ?? {};

    const conflictGrades: GradoEscolar[] = [];
    for (const g of allowedGrados) {
      const list = prevMateriaMap[g] ?? [];
      const match =
        g === sourceGrado
          ? list.find((it) => it.id === sourceItemId)
          : list.find(
              (it) =>
                it.descripcion.trim().replace(/\s+/g, ' ').toLowerCase() ===
                normOrigDesc
            );
      const duplicateOther = list.find(
        (it) =>
          it.id !== match?.id &&
          it.descripcion.trim().replace(/\s+/g, ' ').toLowerCase() === normNewDesc
      );
      if (duplicateOther) {
        conflictGrades.push(g);
      }
    }
    if (conflictGrades.length > 0) {
      return {
        ok: false,
        error: `Ya existe otro indicador igual en: ${conflictGrades.join(', ')}.`,
      };
    }

    const nextMateriaMap: Partial<Record<GradoEscolar, IndicadorBase[]>> = {
      ...prevMateriaMap,
    };
    let nextIndAudit = {
      ...(prev.auditoriaActualizaciones?.indicadoresBanco ?? {}),
    };
    const skippedGrades: GradoEscolar[] = [];
    let updatedCount = 0;
    let createdCount = 0;

    allowedGrados.forEach((g, idx) => {
      const prevList = prevMateriaMap[g] ?? [];
      const match =
        g === sourceGrado
          ? prevList.find((it) => it.id === sourceItemId)
          : prevList.find(
              (it) =>
                it.descripcion.trim().replace(/\s+/g, ' ').toLowerCase() ===
                normOrigDesc
            );

      if (match) {
        const rawNextList: IndicadorBase[] = prevList.map((entry) => {
          if (entry.id !== match.id) return entry;
          const nextIds =
            g === sourceGrado && hasSourceScopeOverride
              ? normalizeEstudianteIds(sourceGradeEstudianteIds)
              : normalizeEstudianteIds(entry.estudianteIds);
          const updated: IndicadorBase = {
            id: entry.id,
            area: cleanArea,
            descripcion: cleanDesc,
            vineta: cleanVineta,
            ...(entry.revisionSupervisor
              ? { revisionSupervisor: entry.revisionSupervisor }
              : {}),
          };
          if (nextIds !== undefined) {
            updated.estudianteIds = nextIds;
          }
          return updated;
        });
        const { stampedList, nextIndAudit: stampedAudit } = stampBankWithAudit(
          prevList,
          rawNextList,
          nextIndAudit
        );
        nextMateriaMap[g] = stampedList;
        nextIndAudit = stampedAudit;
        updatedCount += 1;
      } else if (createIfMissing) {
        const newItem: IndicadorBase = {
          id: `ind_extra_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          area: cleanArea,
          descripcion: cleanDesc,
          vineta: cleanVineta,
        };
        const { stampedList, nextIndAudit: stampedAudit } = stampBankWithAudit(
          prevList,
          [...prevList, newItem],
          nextIndAudit
        );
        nextMateriaMap[g] = stampedList;
        nextIndAudit = stampedAudit;
        createdCount += 1;
      } else {
        skippedGrades.push(g);
      }
    });

    if (updatedCount === 0 && createdCount === 0) {
      return {
        ok: false,
        error: 'Este indicador no existe en ninguno de los grados seleccionados.',
      };
    }

    const nextBanco: ExtraacademicaIndicadoresBanco = {
      ...prevAll,
      [materia]: nextMateriaMap,
    };

    const nextState = syncActiveLapsoSnapshotState({
      ...prev,
      extraacademicaIndicadoresBanco: nextBanco,
      auditoriaActualizaciones: {
        ...(prev.auditoriaActualizaciones ?? {}),
        indicadoresBanco: nextIndAudit,
      },
    });
    schoolStateRef.current = nextState;
    setSchoolState(nextState);

    const saveRes = await runTrackedSave(
      async (): Promise<{ ok: boolean; error?: string }> => {
        if (!supabaseReady) return { ok: true };
        const res = await pushExtraacademicaIndicadoresToSupabase(
          supabaseConfig,
          nextBanco
        );
        if (!res.ok) {
          const msg =
            res.error ??
            'No se pudieron guardar los indicadores extraacadémicos en Supabase.';
          setSupabaseSyncError(msg);
          return { ok: false, error: msg };
        }
        await pushLatestAuditoriaIfReady();
        await pushLatestControlLapsosIfReady();
        setSupabaseSyncError(null);
        return { ok: true };
      },
      (res) => res.ok,
      {
        savingMsg: 'Guardando cambios en indicadores...',
        successMsg: 'Guardado correctamente',
        getError: (res) => res.error,
      }
    );

    return {
      ...saveRes,
      updatedCount,
      createdCount,
      skippedGrades,
    };
  };

  const handleUpdateExtraEvaluacion = (
    studentId: string,
    indicadorId: string,
    nivel: IndicadorNivel | ''
  ) => {
    if (
      !session ||
      (!hasAdminAccess(session) &&
        session.role !== 'supervisor' &&
        session.role !== 'extraacademica')
    ) {
      return;
    }

    const prev = schoolStateRef.current;
    if (isStateReadOnlyForSession(prev)) return;

    if (session.role === 'extraacademica') {
      const ownMateria = session.materiaExtraacademica;
      if (!ownMateria) return;
      const ownMateriaBank =
        prev.extraacademicaIndicadoresBanco?.[ownMateria] ?? {};
      const belongsToOwnMateria = Object.values(ownMateriaBank).some((list) =>
        Array.isArray(list) && list.some((ind) => ind.id === indicadorId)
      );
      if (!belongsToOwnMateria) return;
    }

    const prevEvals = prev.extraacademicaEvaluaciones ?? {};
    const prevStudentMap = { ...(prevEvals[studentId] ?? {}) };
    if (!nivel) {
      delete prevStudentMap[indicadorId];
    } else {
      prevStudentMap[indicadorId] = nivel;
    }

    const nextEvals: ExtraacademicaEvaluacionesMap = { ...prevEvals };
    if (Object.keys(prevStudentMap).length === 0) {
      delete nextEvals[studentId];
    } else {
      nextEvals[studentId] = prevStudentMap;
    }

    const evalActor = buildAuditActor(
      nivel ? `Estimación: ${nivel}` : 'Estimación limpiada'
    );
    const boletaActor = buildAuditActor('Evaluación extraacadémica');

    const nextState = syncActiveLapsoSnapshotState({
      ...prev,
      extraacademicaEvaluaciones: nextEvals,
      ...(evalActor && boletaActor
        ? {
            auditoriaActualizaciones: {
              ...(prev.auditoriaActualizaciones ?? {}),
              indicadoresEvaluados: {
                ...(prev.auditoriaActualizaciones?.indicadoresEvaluados ?? {}),
                [`${studentId}::${indicadorId}`]: evalActor,
              },
              boletas: {
                ...(prev.auditoriaActualizaciones?.boletas ?? {}),
                [studentId]: boletaActor,
              },
            },
          }
        : {}),
    });
    schoolStateRef.current = nextState;
    setSchoolState(nextState);

    scheduleDebouncedSave(
      'extra_evals',
      280,
      async () => {
        if (!supabaseReady) return { ok: true };
        const latestEvals =
          schoolStateRef.current.extraacademicaEvaluaciones ?? {};
        const res = await pushExtraacademicaEvaluacionesToSupabase(
          supabaseConfig,
          latestEvals
        );
        if (!res.ok) {
          const msg =
            res.error ??
            'No se pudo guardar la evaluación extraacadémica en Supabase.';
          setSupabaseSyncError(msg);
          return { ok: false, error: msg };
        }
        await pushLatestAuditoriaIfReady();
        await pushLatestControlLapsosIfReady();
        setSupabaseSyncError(null);
        return { ok: true };
      },
      { savingMsg: 'Guardando estimación...', successMsg: 'Guardado correctamente' }
    );
  };

  const handleUpdateOwnTeacherProfile = (
    newName: string,
    applyToGradeBoletas: boolean
  ) => {
    if (!session || session.role !== 'teacher') return;
    const allowedGrados = getSessionGrados(session);
    if (allowedGrados.length === 0) return;
    const trimmed = newName.trim();
    if (!trimmed) return;

    const actor = buildAuditActor('Nombre de docente actualizado');
    setSession((prev) => (prev ? { ...prev, displayName: trimmed } : prev));
    const prev = schoolStateRef.current;
    const touchedMaestras: Maestra[] = [];
    const nextMaestrasAudit = { ...(prev.auditoriaActualizaciones?.maestras ?? {}) };
    const nextMaestras = prev.maestras.map((m) => {
      const sharesGrade = getMaestraGrados(m).some((g) =>
        allowedGrados.includes(g)
      );
      if ((session.maestraId && m.id === session.maestraId) || sharesGrade) {
        const updated = { ...m, nombre: trimmed };
        touchedMaestras.push(updated);
        if (actor) nextMaestrasAudit[m.id] = actor;
        return updated;
      }
      return m;
    });

    const nextBoletasAudit = { ...(prev.auditoriaActualizaciones?.boletas ?? {}) };
    const now = new Date().toISOString();
    let touchedBoletas: BoletaInforme[] = [];
    let nextState: SchoolDatabaseState = {
      ...prev,
      maestras: nextMaestras,
      auditoriaActualizaciones: {
        ...(prev.auditoriaActualizaciones ?? {}),
        maestras: nextMaestrasAudit,
        boletas: nextBoletasAudit,
      },
    };

    if (applyToGradeBoletas) {
      const affectedGrades = new Set<GradoEscolar>(allowedGrados);
      const synced = syncTeacherNamesAcrossOpenLapsos(
        nextState,
        affectedGrades,
        true
      );
      nextState = synced.nextState;
      touchedBoletas = synced.touchedActiveBoletas;
      if (actor) {
        touchedBoletas.forEach((b) => {
          nextBoletasAudit[b.estudianteId] = actor;
        });
      }
      // Garantiza que también las boletas del grado en el lapso activo usen el nuevo nombre si no había match previo
      const touchedIds = new Set(touchedBoletas.map((b) => b.id));
      const extraActiveBoletas = nextState.boletas.map((b) => {
        if (hasSessionGradeAccess(session, b.grado) && b.docenteNombre !== trimmed) {
          const updatedBol = { ...b, docenteNombre: trimmed, updatedAt: now };
          if (!touchedIds.has(updatedBol.id)) touchedBoletas.push(updatedBol);
          if (actor) nextBoletasAudit[b.estudianteId] = actor;
          return updatedBol;
        }
        return b;
      });
      nextState = syncActiveLapsoSnapshotState({
        ...nextState,
        boletas: extraActiveBoletas,
      });
    } else {
      nextState = syncActiveLapsoSnapshotState(nextState);
    }

    schoolStateRef.current = nextState;
    setSchoolState(nextState);

    void runTrackedSave(
      async () => {
        if (!supabaseReady) return { ok: true };
        if (touchedMaestras.length > 0) {
          const mRes = await pushMaestrasBatch(supabaseConfig, touchedMaestras);
          if (!mRes.ok) {
            const msg =
              mRes.error ??
              'No se pudo guardar el nombre de la docente en Supabase.';
            setSupabaseSyncError(msg);
            return { ok: false, error: msg };
          }
        }
        if (touchedBoletas.length > 0) {
          const bRes = await pushBoletasBatch(
            supabaseConfig,
            touchedBoletas,
            undefined,
            nextState.estudiantes
          );
          if (!bRes.ok) {
            const msg =
              bRes.error ??
              'No se pudieron actualizar las boletas en Supabase.';
            setSupabaseSyncError(msg);
            return { ok: false, error: msg };
          }
        }
        await pushLatestAuditoriaIfReady();
        await pushLatestControlLapsosIfReady();
        setSupabaseSyncError(null);
        return { ok: true };
      },
      (res) => res.ok,
      {
        savingMsg: 'Guardando perfil...',
        successMsg: 'Guardado correctamente',
        getError: (res) => res.error,
      }
    );
  };

  const handleUpdateGradeBoletaDefaults = (
    targetGrado: GradoEscolar | 'Todos',
    defaults: {
      titulo: string;
      proyectoAprendizaje: string;
      fechaEntrega: string;
    }
  ) => {
    if (!session) return;
    const allowedGrados = getSessionGrados(session);

    const matchesScope = (boletaGrado: GradoEscolar): boolean => {
      if (hasAdminAccess(session) || session.role === 'supervisor') {
        return targetGrado === 'Todos' || boletaGrado === targetGrado;
      }
      if (targetGrado !== 'Todos' && allowedGrados.includes(targetGrado)) {
        return boletaGrado === targetGrado;
      }
      return allowedGrados.includes(boletaGrado);
    };

    const prev = schoolStateRef.current;
    if (isStateReadOnlyForSession(prev)) return;
    const now = new Date().toISOString();
    const actor = buildAuditActor('Encabezado y proyecto del grado');
    const touchedIds = new Set<string>();
    const nextBoletasAudit = { ...(prev.auditoriaActualizaciones?.boletas ?? {}) };
    const nextBoletas = prev.boletas.map((b) => {
      if (matchesScope(b.grado)) {
        touchedIds.add(b.id);
        if (actor) nextBoletasAudit[b.estudianteId] = actor;
        return {
          ...b,
          titulo: defaults.titulo,
          proyectoAprendizaje: defaults.proyectoAprendizaje,
          fechaEntrega: defaults.fechaEntrega,
          updatedAt: now,
        };
      }
      return b;
    });

    const nextState = syncActiveLapsoSnapshotState({
      ...prev,
      boletas: nextBoletas,
      auditoriaActualizaciones: {
        ...(prev.auditoriaActualizaciones ?? {}),
        boletas: nextBoletasAudit,
      },
    });
    schoolStateRef.current = nextState;
    setSchoolState(nextState);

    scheduleDebouncedSave(
      'grade_boleta_defaults',
      350,
      async () => {
        if (!supabaseReady || touchedIds.size === 0) return { ok: true };
        const latest = schoolStateRef.current;
        const latestTouched = latest.boletas.filter((b) => touchedIds.has(b.id));
        if (latestTouched.length === 0) return { ok: true };
        const res = await pushBoletasBatch(
          supabaseConfig,
          latestTouched,
          undefined,
          latest.estudiantes
        );
        if (!res.ok) {
          const msg =
            res.error ??
            'No se pudo guardar el encabezado de las boletas en Supabase.';
          setSupabaseSyncError(msg);
          return { ok: false, error: msg };
        }
        await pushLatestAuditoriaIfReady();
        await pushLatestControlLapsosIfReady();
        setSupabaseSyncError(null);
        return { ok: true };
      },
      { savingMsg: 'Guardando cambios...', successMsg: 'Guardado correctamente' }
    );
  };

  const handleUpdateGradeFechaEntrega = (
    targetGrado: GradoEscolar | 'Todos',
    fechaEntrega: string
  ) => {
    if (!session) return;
    const allowedGrados = getSessionGrados(session);
    const cleanFecha = fechaEntrega.trim();
    if (!cleanFecha) return;

    const matchesScope = (boletaGrado: GradoEscolar): boolean => {
      if (hasAdminAccess(session) || session.role === 'supervisor') {
        return targetGrado === 'Todos' || boletaGrado === targetGrado;
      }
      if (targetGrado !== 'Todos' && allowedGrados.includes(targetGrado)) {
        return boletaGrado === targetGrado;
      }
      return allowedGrados.includes(boletaGrado);
    };

    const prev = schoolStateRef.current;
    if (isStateReadOnlyForSession(prev)) return;
    const now = new Date().toISOString();
    const actor = buildAuditActor(`Fecha de entrega: ${cleanFecha}`);
    const touchedBoletas: BoletaInforme[] = [];
    const nextBoletasAudit = { ...(prev.auditoriaActualizaciones?.boletas ?? {}) };
    const nextBoletas = prev.boletas.map((b) => {
      if (matchesScope(b.grado)) {
        const updatedBol: BoletaInforme = {
          ...b,
          fechaEntrega: cleanFecha,
          updatedAt: now,
        };
        touchedBoletas.push(updatedBol);
        if (actor) nextBoletasAudit[b.estudianteId] = actor;
        return updatedBol;
      }
      return b;
    });

    const nextState = syncActiveLapsoSnapshotState({
      ...prev,
      boletas: nextBoletas,
      auditoriaActualizaciones: {
        ...(prev.auditoriaActualizaciones ?? {}),
        boletas: nextBoletasAudit,
      },
    });
    schoolStateRef.current = nextState;
    setSchoolState(nextState);

    void runTrackedSave(
      async () => {
        if (!supabaseReady || touchedBoletas.length === 0) return { ok: true };
        const res = await pushBoletasBatch(
          supabaseConfig,
          touchedBoletas,
          undefined,
          nextState.estudiantes
        );
        if (!res.ok) {
          const msg =
            res.error ?? 'No se pudo guardar la fecha de entrega en Supabase.';
          setSupabaseSyncError(msg);
          return { ok: false, error: msg };
        }
        await pushLatestAuditoriaIfReady();
        await pushLatestControlLapsosIfReady();
        setSupabaseSyncError(null);
        return { ok: true };
      },
      (res) => res.ok,
      {
        savingMsg: 'Guardando fecha de entrega...',
        successMsg: 'Guardado correctamente',
        getError: (res) => res.error,
      }
    );
  };

  const buildGradeIndicatorsMap = (
    stateSnapshot: SchoolDatabaseState
  ): Record<GradoEscolar, IndicadorBase[]> => {
    const map = {} as Record<GradoEscolar, IndicadorBase[]>;
    for (const g of GRADOS_ESCOLARES) {
      const stored = stateSnapshot.indicadoresBanco?.[g];
      if (stored && stored.length > 0) {
        map[g] = stored;
      } else {
        const seen = new Set<string>();
        const derived: IndicadorBase[] = [];
        for (const bol of stateSnapshot.boletas) {
          if (bol.grado !== g) continue;
          for (const ind of bol.indicadores) {
            const dedupeKey = `${ind.area.trim().toLowerCase()}::${ind.descripcion.trim().toLowerCase()}`;
            if (!seen.has(dedupeKey)) {
              seen.add(dedupeKey);
              derived.push({
                id: ind.id,
                area: ind.area,
                descripcion: ind.descripcion,
                vineta: normalizeIndicadorVineta(ind.vineta),
              });
            }
          }
        }
        map[g] = derived;
      }
    }
    return map;
  };

  // Cola serializada para guardar banco de indicadores + boletas de los grados afectados sin carreras ni errores FK
  const enqueueBankAndGradeBoletasSave = useCallback(
    (affectedGrados: GradoEscolar[]): Promise<{ ok: boolean; error?: string }> => {
      if (!supabaseReady) return Promise.resolve({ ok: true });
      for (const g of affectedGrados) {
        bankPendingGradesRef.current.add(g);
      }
      if (bankSavePromiseRef.current) {
        return bankSavePromiseRef.current;
      }

      const promise = (async (): Promise<{ ok: boolean; error?: string }> => {
        let lastError: string | undefined;
        try {
          while (bankPendingGradesRef.current.size > 0) {
            const batchGrados = Array.from(bankPendingGradesRef.current);
            bankPendingGradesRef.current.clear();

            const latest = schoolStateRef.current;
            const latestBanco: Partial<Record<GradoEscolar, IndicadorBase[]>> = {
              ...buildGradeIndicatorsMap(latest),
              ...(latest.indicadoresBanco ?? {}),
            };

            const bankRes = await pushIndicadoresBancoToSupabase(
              supabaseConfig,
              latestBanco
            );
            if (!bankRes.ok) {
              lastError =
                bankRes.error ??
                'No se pudo guardar el banco de indicadores en Supabase.';
              setSupabaseSyncError(lastError);
              continue;
            }

            const targetStudents = latest.estudiantes.filter((e) =>
              batchGrados.includes(e.grado)
            );
            const targetBoletas = latest.boletas.filter((b) =>
              batchGrados.includes(b.grado)
            );
            if (targetBoletas.length > 0) {
              const bolRes = await pushBoletasBatch(
                supabaseConfig,
                targetBoletas,
                undefined,
                targetStudents
              );
              if (!bolRes.ok) {
                lastError =
                  bolRes.error ??
                  'Los indicadores se guardaron en el banco, pero falló la actualización de boletas en Supabase.';
                setSupabaseSyncError(lastError);
                continue;
              }
            }

            if (latest.auditoriaActualizaciones) {
              await pushAuditoriaActualizacionesToSupabase(
                supabaseConfig,
                latest.auditoriaActualizaciones
              );
            }
            await pushControlPeriodosLapsosToSupabase(
              supabaseConfig,
              resolveControlPeriodosLapsos(latest)
            );

            lastError = undefined;
            setSupabaseSyncError(null);
          }
          return lastError ? { ok: false, error: lastError } : { ok: true };
        } finally {
          bankSavePromiseRef.current = null;
        }
      })();

      bankSavePromiseRef.current = promise;
      return promise;
    },
    [supabaseReady, supabaseConfig]
  );

  const handleSaveGradeIndicatorsBank = async (
    grado: GradoEscolar,
    nextBank: IndicadorBase[]
  ): Promise<{ ok: boolean; error?: string }> => {
    if (session?.role === 'teacher' && !hasSessionGradeAccess(session, grado)) {
      return { ok: false, error: 'Sin permisos para editar indicadores de este grado.' };
    }

    const prev = schoolStateRef.current;
    if (isStateReadOnlyForSession(prev)) {
      return {
        ok: false,
        error: 'Este lapso está cerrado. Solo el Administrador puede realizar cambios.',
      };
    }
    const currentBankMap = buildGradeIndicatorsMap(prev);
    const prevGradeList = currentBankMap[grado] ?? [];
    const { stampedList: normalizedBank, nextIndAudit } = stampBankWithAudit(
      prevGradeList,
      nextBank,
      prev.auditoriaActualizaciones?.indicadoresBanco ?? {}
    );

    const now = new Date().toISOString();
    const nextBoletas = prev.boletas.map((b) => {
      if (b.grado !== grado) return b;

      const nextIndicadores: IndicadorEvaluado[] = normalizedBank
        .filter((base) => doesIndicatorApplyToStudent(base, b.estudianteId))
        .map((base) => {
          const existingById = b.indicadores.find((i) => i.id === base.id);
          const existingByText =
            existingById ??
            b.indicadores.find(
              (i) =>
                i.area.trim().toLowerCase() === base.area.trim().toLowerCase() &&
                i.descripcion.trim().toLowerCase() ===
                  base.descripcion.trim().toLowerCase()
            );
          return {
            id: base.id,
            area: base.area,
            descripcion: base.descripcion,
            nivel: existingByText?.nivel ?? '',
            vineta: normalizeIndicadorVineta(base.vineta),
          };
        });

      return {
        ...b,
        indicadores: nextIndicadores,
        updatedAt: now,
      };
    });

    const nextBanco: Partial<Record<GradoEscolar, IndicadorBase[]>> = {
      ...currentBankMap,
      [grado]: normalizedBank,
    };

    const nextState = syncActiveLapsoSnapshotState({
      ...prev,
      indicadoresBanco: nextBanco,
      boletas: nextBoletas,
      auditoriaActualizaciones: {
        ...(prev.auditoriaActualizaciones ?? {}),
        indicadoresBanco: nextIndAudit,
      },
    });
    schoolStateRef.current = nextState;
    setSchoolState(nextState);

    return runTrackedSave(
      async (): Promise<{ ok: boolean; error?: string }> => {
        if (!supabaseReady) return { ok: true };
        return enqueueBankAndGradeBoletasSave([grado]);
      },
      (res) => res.ok,
      {
        savingMsg: 'Guardando indicadores...',
        successMsg: 'Guardado correctamente',
        getError: (res) => res.error,
      }
    );
  };

  const handleSaveGradeIndicatorsOrder = async (
    grado: GradoEscolar,
    orderedIds: string[],
    nextGradeBank?: IndicadorBase[]
  ): Promise<{ ok: boolean; error?: string }> => {
    if (session?.role === 'extraacademica') {
      return {
        ok: false,
        error: 'Sin permisos para ordenar indicadores del grado.',
      };
    }
    if (session?.role === 'teacher' && !hasSessionGradeAccess(session, grado)) {
      return {
        ok: false,
        error: 'Sin permisos para ordenar indicadores de este grado.',
      };
    }

    const prev = schoolStateRef.current;
    if (isStateReadOnlyForSession(prev)) {
      return {
        ok: false,
        error: 'Este lapso está cerrado. Solo el Administrador puede realizar cambios.',
      };
    }
    const actor = buildAuditActor('Orden de indicadores del grado');
    const nextOrdenMap: Partial<Record<GradoEscolar, string[]>> = {
      ...(prev.indicadoresOrdenPorGrado ?? {}),
      [grado]: orderedIds,
    };

    let nextBanco = prev.indicadoresBanco;
    let nextBoletas = prev.boletas;
    let gradeBankChanged = false;

    if (Array.isArray(nextGradeBank)) {
      const prevGradeBank = buildGradeIndicatorsMap(prev)[grado] ?? [];
      const sameGradeOrder =
        prevGradeBank.length === nextGradeBank.length &&
        prevGradeBank.every((item, idx) => item.id === nextGradeBank[idx]?.id);

      if (!sameGradeOrder) {
        gradeBankChanged = true;
        const normalizedBank: IndicadorBase[] = nextGradeBank.map((base) => {
          const cleanIds = normalizeEstudianteIds(base.estudianteIds);
          const prevEntry = prevGradeBank.find((p) => p.id === base.id);
          const preservedAudit = base.actualizadoPor ?? prevEntry?.actualizadoPor;
          const preservedRevision =
            base.revisionSupervisor ?? prevEntry?.revisionSupervisor;
          return {
            id: base.id,
            area: base.area,
            descripcion: base.descripcion,
            vineta: base.vineta,
            ...(cleanIds !== undefined ? { estudianteIds: cleanIds } : {}),
            ...(preservedRevision ? { revisionSupervisor: preservedRevision } : {}),
            ...(preservedAudit ? { actualizadoPor: preservedAudit } : {}),
          };
        });

        const now = new Date().toISOString();
        nextBoletas = prev.boletas.map((b) => {
          if (b.grado !== grado) return b;
          const nextIndicadores: IndicadorEvaluado[] = normalizedBank
            .filter((base) => doesIndicatorApplyToStudent(base, b.estudianteId))
            .map((base) => {
              const existingById = b.indicadores.find((i) => i.id === base.id);
              const existingByText =
                existingById ??
                b.indicadores.find(
                  (i) =>
                    i.area.trim().toLowerCase() === base.area.trim().toLowerCase() &&
                    i.descripcion.trim().toLowerCase() ===
                      base.descripcion.trim().toLowerCase()
                );
              return {
                id: base.id,
                area: base.area,
                descripcion: base.descripcion,
                nivel: existingByText?.nivel ?? '',
                vineta: normalizeIndicadorVineta(base.vineta),
              };
            });

          return {
            ...b,
            indicadores: nextIndicadores,
            updatedAt: now,
          };
        });

        nextBanco = {
          ...buildGradeIndicatorsMap(prev),
          [grado]: normalizedBank,
        };
      }
    }

    const nextState = syncActiveLapsoSnapshotState({
      ...prev,
      ...(gradeBankChanged
        ? { indicadoresBanco: nextBanco, boletas: nextBoletas }
        : {}),
      indicadoresOrdenPorGrado: nextOrdenMap,
      ...(actor
        ? {
            auditoriaActualizaciones: {
              ...(prev.auditoriaActualizaciones ?? {}),
              ordenPorGrado: {
                ...(prev.auditoriaActualizaciones?.ordenPorGrado ?? {}),
                [grado]: actor,
              },
            },
          }
        : {}),
    });
    schoolStateRef.current = nextState;
    setSchoolState(nextState);

    return runTrackedSave(
      async (): Promise<{ ok: boolean; error?: string }> => {
        if (!supabaseReady) return { ok: true };
        if (gradeBankChanged) {
          const bankRes = await enqueueBankAndGradeBoletasSave([grado]);
          if (!bankRes.ok) {
            return bankRes;
          }
        }
        const orderRes = await pushIndicadoresOrdenToSupabase(
          supabaseConfig,
          nextOrdenMap,
          nextState.indicadoresOrdenPorEstudiante ?? {}
        );
        if (!orderRes.ok) {
          const msg =
            orderRes.error ??
            'No se pudo guardar el orden de indicadores en Supabase.';
          setSupabaseSyncError(msg);
          return { ok: false, error: msg };
        }
        await pushLatestAuditoriaIfReady();
        await pushLatestControlLapsosIfReady();
        setSupabaseSyncError(null);
        return { ok: true };
      },
      (res) => res.ok,
      {
        savingMsg: 'Ordenando indicadores...',
        successMsg: 'Guardado correctamente',
        getError: (res) => res.error,
      }
    );
  };

  const handleSaveStudentIndicatorsOrder = async (
    studentId: string,
    orderedIds: string[] | null
  ): Promise<{ ok: boolean; error?: string }> => {
    const prev = schoolStateRef.current;
    if (isStateReadOnlyForSession(prev)) {
      return {
        ok: false,
        error: 'Este lapso está cerrado. Solo el Administrador puede realizar cambios.',
      };
    }
    const student = prev.estudiantes.find((e) => e.id === studentId);
    if (!student || session?.role === 'extraacademica') {
      return {
        ok: false,
        error: 'Sin permisos para ordenar indicadores de esta boleta.',
      };
    }
    if (
      session?.role === 'teacher' &&
      !hasSessionGradeAccess(session, student.grado)
    ) {
      return {
        ok: false,
        error: 'Sin permisos para ordenar indicadores de este grado.',
      };
    }

    const nextPorEstudiante: Record<string, string[]> = {
      ...(prev.indicadoresOrdenPorEstudiante ?? {}),
    };
    if (orderedIds === null || orderedIds.length === 0) {
      delete nextPorEstudiante[studentId];
    } else {
      nextPorEstudiante[studentId] = orderedIds;
    }

    const actor = buildAuditActor(
      orderedIds === null || orderedIds.length === 0
        ? 'Orden restaurado al grado'
        : 'Orden personalizado de boleta'
    );

    const nextState = syncActiveLapsoSnapshotState({
      ...prev,
      indicadoresOrdenPorEstudiante: nextPorEstudiante,
      ...(actor
        ? {
            auditoriaActualizaciones: {
              ...(prev.auditoriaActualizaciones ?? {}),
              ordenPorEstudiante: {
                ...(prev.auditoriaActualizaciones?.ordenPorEstudiante ?? {}),
                [studentId]: actor,
              },
            },
          }
        : {}),
    });
    schoolStateRef.current = nextState;
    setSchoolState(nextState);

    return runTrackedSave(
      async (): Promise<{ ok: boolean; error?: string }> => {
        if (!supabaseReady) return { ok: true };
        const orderRes = await pushIndicadoresOrdenToSupabase(
          supabaseConfig,
          nextState.indicadoresOrdenPorGrado ?? {},
          nextPorEstudiante
        );
        if (!orderRes.ok) {
          const msg =
            orderRes.error ??
            'No se pudo guardar el orden de indicadores de la boleta en Supabase.';
          setSupabaseSyncError(msg);
          return { ok: false, error: msg };
        }
        await pushLatestAuditoriaIfReady();
        await pushLatestControlLapsosIfReady();
        setSupabaseSyncError(null);
        return { ok: true };
      },
      (res) => res.ok,
      {
        savingMsg: 'Ordenando indicadores...',
        successMsg: 'Guardado correctamente',
        getError: (res) => res.error,
      }
    );
  };

  const handleAddIndicatorToGrades = (
    targetGrados: GradoEscolar[],
    indicator: Omit<IndicadorBase, 'id'>
  ): {
    ok: boolean;
    duplicates?: Array<{ grado: GradoEscolar; existing: IndicadorBase }>;
  } => {
    if (!session) return { ok: false };
    const allowedGrados = Array.from(
      new Set(
        targetGrados.filter(
          (g) =>
            hasAdminAccess(session) ||
            session.role === 'supervisor' ||
            hasSessionGradeAccess(session, g)
        )
      )
    );
    if (allowedGrados.length === 0) return { ok: false };

    const cleanArea = indicator.area.trim() || 'General';
    const cleanDesc = indicator.descripcion.trim();
    const cleanVineta = normalizeIndicadorVineta(indicator.vineta);
    const scopedStudentIds =
      allowedGrados.length === 1
        ? normalizeEstudianteIds(indicator.estudianteIds)
        : undefined;
    if (!cleanDesc) return { ok: false };

    const normDesc = cleanDesc.replace(/\s+/g, ' ').toLowerCase();
    const prev = schoolStateRef.current;
    if (isStateReadOnlyForSession(prev)) return { ok: false };
    const currentBankMap = buildGradeIndicatorsMap(prev);

    const duplicates: Array<{ grado: GradoEscolar; existing: IndicadorBase }> = [];
    for (const grado of allowedGrados) {
      const existingMatch = (currentBankMap[grado] ?? []).find(
        (item) => item.descripcion.trim().replace(/\s+/g, ' ').toLowerCase() === normDesc
      );
      if (existingMatch) {
        duplicates.push({ grado, existing: existingMatch });
      }
    }
    if (duplicates.length > 0) {
      return { ok: false, duplicates };
    }

    const now = new Date().toISOString();
    const actor = buildAuditActor('Indicador creado');
    const nextIndAudit = { ...(prev.auditoriaActualizaciones?.indicadoresBanco ?? {}) };
    const newItemByGrade = new Map<GradoEscolar, IndicadorBase>();
    const nextBanco: Partial<Record<GradoEscolar, IndicadorBase[]>> = {
      ...currentBankMap,
    };

    allowedGrados.forEach((grado, idx) => {
      const currentList = currentBankMap[grado] ?? [];
      const newItem: IndicadorBase = {
        id: `ind_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        area: cleanArea,
        descripcion: cleanDesc,
        vineta: cleanVineta,
        ...(scopedStudentIds !== undefined
          ? { estudianteIds: scopedStudentIds }
          : {}),
        ...(actor ? { actualizadoPor: actor } : {}),
      };
      if (actor) {
        nextIndAudit[newItem.id] = actor;
      }
      newItemByGrade.set(grado, newItem);
      nextBanco[grado] = [...currentList, newItem];
    });

    const nextBoletas = prev.boletas.map((b) => {
      const newItem = newItemByGrade.get(b.grado);
      if (!newItem) return b;
      const gradeBank = nextBanco[b.grado] ?? [];
      const nextIndicadores: IndicadorEvaluado[] = gradeBank
        .filter((base) => doesIndicatorApplyToStudent(base, b.estudianteId))
        .map((base) => {
          const existingById = b.indicadores.find((i) => i.id === base.id);
          const existingByText =
            existingById ??
            b.indicadores.find(
              (i) =>
                i.descripcion.trim().replace(/\s+/g, ' ').toLowerCase() ===
                base.descripcion.trim().replace(/\s+/g, ' ').toLowerCase()
            );
          return {
            id: base.id,
            area: base.area,
            descripcion: base.descripcion,
            nivel: existingByText?.nivel ?? '',
            vineta: normalizeIndicadorVineta(base.vineta),
          };
        });
      return {
        ...b,
        indicadores: nextIndicadores,
        updatedAt: now,
      };
    });

    const nextState = syncActiveLapsoSnapshotState({
      ...prev,
      indicadoresBanco: nextBanco,
      boletas: nextBoletas,
      auditoriaActualizaciones: {
        ...(prev.auditoriaActualizaciones ?? {}),
        indicadoresBanco: nextIndAudit,
      },
    });
    schoolStateRef.current = nextState;
    setSchoolState(nextState);

    void runTrackedSave(
      async () => {
        if (!supabaseReady) return { ok: true };
        return enqueueBankAndGradeBoletasSave(allowedGrados);
      },
      (res) => res.ok,
      {
        savingMsg: 'Guardando indicador...',
        successMsg: 'Guardado correctamente',
        getError: (res) => res.error,
      }
    );
    return { ok: true };
  };

  const handleUpdateIndicatorAcrossGrades = async (params: {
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
  }): Promise<{
    ok: boolean;
    error?: string;
    updatedCount?: number;
    createdCount?: number;
    skippedGrades?: GradoEscolar[];
  }> => {
    const {
      sourceGrado,
      sourceItemId,
      originalDescripcion,
      targetGrados,
      nextArea,
      nextDescripcion,
      nextVineta,
      sourceGradeEstudianteIds,
      hasSourceScopeOverride,
      createIfMissing = false,
    } = params;

    if (!session || session.role === 'extraacademica') {
      return { ok: false, error: 'Sin permisos para editar indicadores.' };
    }

    const prev = schoolStateRef.current;
    if (isStateReadOnlyForSession(prev)) {
      return {
        ok: false,
        error: 'Este lapso está cerrado. Solo el Administrador puede realizar cambios.',
      };
    }

    const allowedGrados = Array.from(
      new Set(
        targetGrados.filter(
          (g) =>
            hasAdminAccess(session) ||
            session.role === 'supervisor' ||
            hasSessionGradeAccess(session, g)
        )
      )
    );
    if (allowedGrados.length === 0) {
      return { ok: false, error: 'Selecciona al menos un grado válido.' };
    }

    const cleanArea = nextArea.trim() || 'General';
    const cleanDesc = nextDescripcion.trim();
    if (!cleanDesc) {
      return {
        ok: false,
        error: 'La descripción del indicador no puede quedar vacía.',
      };
    }
    const cleanVineta = normalizeIndicadorVineta(nextVineta);
    const normOrigDesc = originalDescripcion.trim().replace(/\s+/g, ' ').toLowerCase();
    const normNewDesc = cleanDesc.replace(/\s+/g, ' ').toLowerCase();

    const currentBankMap = buildGradeIndicatorsMap(prev);

    const conflictGrades: GradoEscolar[] = [];
    for (const g of allowedGrados) {
      const list = currentBankMap[g] ?? [];
      const match =
        g === sourceGrado
          ? list.find((it) => it.id === sourceItemId)
          : list.find(
              (it) =>
                it.descripcion.trim().replace(/\s+/g, ' ').toLowerCase() ===
                normOrigDesc
            );
      const duplicateOther = list.find(
        (it) =>
          it.id !== match?.id &&
          it.descripcion.trim().replace(/\s+/g, ' ').toLowerCase() === normNewDesc
      );
      if (duplicateOther) {
        conflictGrades.push(g);
      }
    }
    if (conflictGrades.length > 0) {
      return {
        ok: false,
        error: `Ya existe otro indicador igual en: ${conflictGrades.join(', ')}.`,
      };
    }

    const nextBanco: Partial<Record<GradoEscolar, IndicadorBase[]>> = {
      ...currentBankMap,
    };
    let nextIndAudit = {
      ...(prev.auditoriaActualizaciones?.indicadoresBanco ?? {}),
    };
    const touchedGrados: GradoEscolar[] = [];
    const skippedGrades: GradoEscolar[] = [];
    let updatedCount = 0;
    let createdCount = 0;

    allowedGrados.forEach((g, idx) => {
      const prevList = currentBankMap[g] ?? [];
      const match =
        g === sourceGrado
          ? prevList.find((it) => it.id === sourceItemId)
          : prevList.find(
              (it) =>
                it.descripcion.trim().replace(/\s+/g, ' ').toLowerCase() ===
                normOrigDesc
            );

      if (match) {
        const rawNextList: IndicadorBase[] = prevList.map((entry) => {
          if (entry.id !== match.id) return entry;
          const nextIds =
            g === sourceGrado && hasSourceScopeOverride
              ? normalizeEstudianteIds(sourceGradeEstudianteIds)
              : normalizeEstudianteIds(entry.estudianteIds);
          const updated: IndicadorBase = {
            id: entry.id,
            area: cleanArea,
            descripcion: cleanDesc,
            vineta: cleanVineta,
            ...(entry.revisionSupervisor
              ? { revisionSupervisor: entry.revisionSupervisor }
              : {}),
          };
          if (nextIds !== undefined) {
            updated.estudianteIds = nextIds;
          }
          return updated;
        });
        const { stampedList, nextIndAudit: stampedAudit } = stampBankWithAudit(
          prevList,
          rawNextList,
          nextIndAudit
        );
        nextBanco[g] = stampedList;
        nextIndAudit = stampedAudit;
        touchedGrados.push(g);
        updatedCount += 1;
      } else if (createIfMissing) {
        const newItem: IndicadorBase = {
          id: `ind_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          area: cleanArea,
          descripcion: cleanDesc,
          vineta: cleanVineta,
        };
        const { stampedList, nextIndAudit: stampedAudit } = stampBankWithAudit(
          prevList,
          [...prevList, newItem],
          nextIndAudit
        );
        nextBanco[g] = stampedList;
        nextIndAudit = stampedAudit;
        touchedGrados.push(g);
        createdCount += 1;
      } else {
        skippedGrades.push(g);
      }
    });

    if (touchedGrados.length === 0) {
      return {
        ok: false,
        error: 'Este indicador no existe en ninguno de los grados seleccionados.',
      };
    }

    const touchedSet = new Set(touchedGrados);
    const now = new Date().toISOString();
    const nextBoletas = prev.boletas.map((b) => {
      if (!touchedSet.has(b.grado)) return b;
      const gradeBank = nextBanco[b.grado] ?? [];
      const nextIndicadores: IndicadorEvaluado[] = gradeBank
        .filter((base) => doesIndicatorApplyToStudent(base, b.estudianteId))
        .map((base) => {
          const existingById = b.indicadores.find((i) => i.id === base.id);
          const existingByText =
            existingById ??
            b.indicadores.find(
              (i) =>
                i.area.trim().toLowerCase() === base.area.trim().toLowerCase() &&
                i.descripcion.trim().toLowerCase() ===
                  base.descripcion.trim().toLowerCase()
            );
          return {
            id: base.id,
            area: base.area,
            descripcion: base.descripcion,
            nivel: existingByText?.nivel ?? '',
            vineta: normalizeIndicadorVineta(base.vineta),
          };
        });
      return {
        ...b,
        indicadores: nextIndicadores,
        updatedAt: now,
      };
    });

    const nextState = syncActiveLapsoSnapshotState({
      ...prev,
      indicadoresBanco: nextBanco,
      boletas: nextBoletas,
      auditoriaActualizaciones: {
        ...(prev.auditoriaActualizaciones ?? {}),
        indicadoresBanco: nextIndAudit,
      },
    });
    schoolStateRef.current = nextState;
    setSchoolState(nextState);

    const saveRes = await runTrackedSave(
      async (): Promise<{ ok: boolean; error?: string }> => {
        if (!supabaseReady) return { ok: true };
        return enqueueBankAndGradeBoletasSave(touchedGrados);
      },
      (res) => res.ok,
      {
        savingMsg: 'Guardando cambios en indicadores...',
        successMsg: 'Guardado correctamente',
        getError: (res) => res.error,
      }
    );

    return {
      ...saveRes,
      updatedCount,
      createdCount,
      skippedGrades,
    };
  };

  const handleCreateStudent = (student: Estudiante, boleta: BoletaInforme) => {
    if (
      session?.role === 'teacher' &&
      !hasSessionGradeAccess(session, student.grado)
    ) {
      return;
    }
    const prev = schoolStateRef.current;
    if (isStateReadOnlyForSession(prev)) return;
    const estActor = buildAuditActor('Estudiante registrado');
    const bolActor = buildAuditActor('Boleta inicializada');
    const nextState = syncActiveLapsoSnapshotState({
      ...prev,
      estudiantes: [...prev.estudiantes, student].sort(
        compareEstudiantesByGradoAndName
      ),
      boletas: [...prev.boletas, boleta],
      ...(estActor && bolActor
        ? {
            auditoriaActualizaciones: {
              ...(prev.auditoriaActualizaciones ?? {}),
              estudiantes: {
                ...(prev.auditoriaActualizaciones?.estudiantes ?? {}),
                [student.id]: estActor,
              },
              boletas: {
                ...(prev.auditoriaActualizaciones?.boletas ?? {}),
                [student.id]: bolActor,
              },
            },
          }
        : {}),
    });
    schoolStateRef.current = nextState;
    setSchoolState(nextState);
    void runTrackedSave(
      () => enqueueStudentAndBoletaSave(student.id),
      (res) => res.ok,
      {
        savingMsg: 'Guardando estudiante...',
        successMsg: 'Guardado correctamente',
        getError: (res) => res.error,
      }
    );
  };

  const handleUpdateStudent = (student: Estudiante) => {
    if (
      session?.role === 'teacher' &&
      !hasSessionGradeAccess(session, student.grado)
    ) {
      return;
    }
    const prev = schoolStateRef.current;
    if (isStateReadOnlyForSession(prev)) return;
    const prevStudent = prev.estudiantes.find((e) => e.id === student.id);
    const changedFields: string[] = [];
    if (prevStudent) {
      if (prevStudent.nombres !== student.nombres) changedFields.push('Nombres');
      if (prevStudent.apellidos !== student.apellidos) changedFields.push('Apellidos');
      if (prevStudent.grado !== student.grado) changedFields.push('Grado');
      if ((prevStudent.seccion ?? 'A') !== (student.seccion ?? 'A')) {
        changedFields.push('Sección');
      }
      if (
        (prevStudent.tipoCedula ?? 'C.E.') !== (student.tipoCedula ?? 'C.E.') ||
        (prevStudent.cedulaEscolar ?? '') !== (student.cedulaEscolar ?? '')
      ) {
        changedFields.push('Cédula');
      }
      if ((prevStudent.sexo ?? '') !== (student.sexo ?? '')) {
        changedFields.push('Sexo');
      }
      if (prevStudent.edad !== student.edad) changedFields.push('Edad');
      if (prevStudent.lugarNacimiento !== student.lugarNacimiento) {
        changedFields.push('Lugar nac.');
      }
      if (prevStudent.fechaNacimiento !== student.fechaNacimiento) {
        changedFields.push('Fecha nac.');
      }
      if (prevStudent.representante !== student.representante) {
        changedFields.push('Representante');
      }
    }
    const detalle =
      changedFields.length > 0
        ? `Datos: ${changedFields.slice(0, 3).join(', ')}${changedFields.length > 3 ? '...' : ''}`
        : 'Datos del estudiante';
    const estActor = buildAuditActor(detalle);

    const nextStudents = prev.estudiantes
      .map((e) => (e.id === student.id ? student : e))
      .sort(compareEstudiantesByGradoAndName);
    const nextState = syncActiveLapsoSnapshotState({
      ...prev,
      estudiantes: nextStudents,
      ...(estActor
        ? {
            auditoriaActualizaciones: {
              ...(prev.auditoriaActualizaciones ?? {}),
              estudiantes: {
                ...(prev.auditoriaActualizaciones?.estudiantes ?? {}),
                [student.id]: estActor,
              },
            },
          }
        : {}),
    });
    schoolStateRef.current = nextState;
    setSchoolState(nextState);
    scheduleDebouncedSave(
      `student:${student.id}`,
      400,
      () => enqueueStudentAndBoletaSave(student.id),
      { savingMsg: 'Guardando cambios...', successMsg: 'Guardado correctamente' }
    );
  };

  const handleUpdateBoleta = (boleta: BoletaInforme) => {
    if (
      session?.role === 'teacher' &&
      !hasSessionGradeAccess(session, boleta.grado)
    ) {
      return;
    }
    const prev = schoolStateRef.current;
    if (isStateReadOnlyForSession(prev)) return;
    const stamped = { ...boleta, updatedAt: new Date().toISOString() };
    const prevBoleta = prev.boletas.find((b) => b.id === stamped.id);

    const nextIndEvalAudit = {
      ...(prev.auditoriaActualizaciones?.indicadoresEvaluados ?? {}),
    };
    let evalChanged = false;
    stamped.indicadores.forEach((ind) => {
      const prevInd = prevBoleta?.indicadores.find((p) => p.id === ind.id);
      const prevNivel = prevInd?.nivel ?? '';
      const nextNivel = ind.nivel ?? '';
      if (prevNivel !== nextNivel) {
        evalChanged = true;
        const indActor = buildAuditActor(
          nextNivel ? `Estimación: ${nextNivel}` : 'Estimación limpiada'
        );
        if (indActor) {
          nextIndEvalAudit[`${stamped.estudianteId}::${ind.id}`] = indActor;
        }
      }
    });

    const headerChanged: string[] = [];
    if (prevBoleta) {
      if ((prevBoleta.recomendaciones ?? '') !== (stamped.recomendaciones ?? '')) {
        headerChanged.push('Observaciones');
      }
      if ((prevBoleta.fechaEntrega ?? '') !== (stamped.fechaEntrega ?? '')) {
        headerChanged.push('Fecha de entrega');
      }
      if ((prevBoleta.titulo ?? '') !== (stamped.titulo ?? '')) {
        headerChanged.push('Título');
      }
      if (
        (prevBoleta.proyectoAprendizaje ?? '') !==
        (stamped.proyectoAprendizaje ?? '')
      ) {
        headerChanged.push('Proyecto');
      }
      if ((prevBoleta.docenteNombre ?? '') !== (stamped.docenteNombre ?? '')) {
        headerChanged.push('Docente');
      }
    }

    const boletaDetalle =
      evalChanged && headerChanged.length === 0
        ? 'Evaluación de indicadores'
        : headerChanged.length > 0 && evalChanged
          ? `${headerChanged.join(', ')} y evaluación`
          : headerChanged.length > 0
            ? headerChanged.join(', ')
            : 'Datos de boleta';

    const boletaActor = buildAuditActor(boletaDetalle);
    const nextBoletas = prev.boletas.map((b) =>
      b.id === stamped.id ? stamped : b
    );
    const nextState = syncActiveLapsoSnapshotState({
      ...prev,
      boletas: nextBoletas,
      ...(boletaActor
        ? {
            auditoriaActualizaciones: {
              ...(prev.auditoriaActualizaciones ?? {}),
              indicadoresEvaluados: nextIndEvalAudit,
              boletas: {
                ...(prev.auditoriaActualizaciones?.boletas ?? {}),
                [stamped.estudianteId]: boletaActor,
              },
            },
          }
        : {}),
    });
    schoolStateRef.current = nextState;
    setSchoolState(nextState);
    scheduleDebouncedSave(
      `student:${stamped.estudianteId}`,
      400,
      () => enqueueStudentAndBoletaSave(stamped.estudianteId),
      { savingMsg: 'Guardando cambios...', successMsg: 'Guardado correctamente' }
    );
  };

  const handleDeleteStudent = (studentId: string) => {
    const prev = schoolStateRef.current;
    if (isStateReadOnlyForSession(prev)) return;
    const target = prev.estudiantes.find((e) => e.id === studentId);
    if (!target) return;
    if (
      session?.role === 'teacher' &&
      !hasSessionGradeAccess(session, target.grado)
    ) {
      return;
    }

    const targetGradeBank = prev.indicadoresBanco?.[target.grado];
    let bancoUpdated = false;
    let nextIndicadoresBanco = prev.indicadoresBanco;
    if (Array.isArray(targetGradeBank)) {
      const cleanedGradeBank = targetGradeBank.map((ind) => {
        if (!Array.isArray(ind.estudianteIds) || !ind.estudianteIds.includes(studentId)) {
          return ind;
        }
        bancoUpdated = true;
        return {
          ...ind,
          estudianteIds: ind.estudianteIds.filter((id) => id !== studentId),
        };
      });
      if (bancoUpdated) {
        nextIndicadoresBanco = {
          ...prev.indicadoresBanco,
          [target.grado]: cleanedGradeBank,
        };
      }
    }

    let extraBancoUpdated = false;
    let nextExtraBanco = prev.extraacademicaIndicadoresBanco;
    if (nextExtraBanco) {
      const cleanedExtraBanco: ExtraacademicaIndicadoresBanco = { ...nextExtraBanco };
      for (const [materiaKey, gradeMap] of Object.entries(cleanedExtraBanco)) {
        if (!gradeMap) continue;
        const list = gradeMap[target.grado];
        if (!Array.isArray(list)) continue;
        let listChanged = false;
        const cleanedList = list.map((ind) => {
          if (
            !Array.isArray(ind.estudianteIds) ||
            !ind.estudianteIds.includes(studentId)
          ) {
            return ind;
          }
          listChanged = true;
          extraBancoUpdated = true;
          return {
            ...ind,
            estudianteIds: ind.estudianteIds.filter((id) => id !== studentId),
          };
        });
        if (listChanged) {
          cleanedExtraBanco[materiaKey as MateriaExtraacademica] = {
            ...gradeMap,
            [target.grado]: cleanedList,
          };
        }
      }
      if (extraBancoUpdated) {
        nextExtraBanco = cleanedExtraBanco;
      }
    }

    const hadExtraEvals = Boolean(prev.extraacademicaEvaluaciones?.[studentId]);
    let nextExtraEvals = prev.extraacademicaEvaluaciones;
    if (hadExtraEvals && nextExtraEvals) {
      const copy = { ...nextExtraEvals };
      delete copy[studentId];
      nextExtraEvals = copy;
    }

    const hadStudentOrder = Boolean(
      prev.indicadoresOrdenPorEstudiante?.[studentId]
    );
    let nextStudentOrder = prev.indicadoresOrdenPorEstudiante;
    if (hadStudentOrder && nextStudentOrder) {
      const copy = { ...nextStudentOrder };
      delete copy[studentId];
      nextStudentOrder = copy;
    }

    const nextState = syncActiveLapsoSnapshotState({
      ...prev,
      estudiantes: prev.estudiantes.filter((e) => e.id !== studentId),
      boletas: prev.boletas.filter((b) => b.estudianteId !== studentId),
      ...(bancoUpdated ? { indicadoresBanco: nextIndicadoresBanco } : {}),
      ...(extraBancoUpdated
        ? { extraacademicaIndicadoresBanco: nextExtraBanco }
        : {}),
      ...(hadExtraEvals ? { extraacademicaEvaluaciones: nextExtraEvals } : {}),
      ...(hadStudentOrder
        ? { indicadoresOrdenPorEstudiante: nextStudentOrder }
        : {}),
    });
    schoolStateRef.current = nextState;
    setSchoolState(nextState);
    void runTrackedSave(
      async () => {
        if (!supabaseReady) return { ok: true };
        const delRes = await removeEstudianteFromSupabase(
          supabaseConfig,
          studentId
        );
        if (!delRes.ok) {
          const msg =
            delRes.error ?? 'No se pudo eliminar el estudiante en Supabase.';
          setSupabaseSyncError(msg);
          return { ok: false, error: msg };
        }
        setSupabaseSyncError(null);
        if (bancoUpdated && nextIndicadoresBanco) {
          await pushIndicadoresBancoToSupabase(supabaseConfig, {
            ...buildGradeIndicatorsMap(nextState),
            ...nextIndicadoresBanco,
          });
        }
        if (extraBancoUpdated && nextExtraBanco) {
          await pushExtraacademicaIndicadoresToSupabase(
            supabaseConfig,
            nextExtraBanco
          );
        }
        if (hadExtraEvals && nextExtraEvals) {
          await pushExtraacademicaEvaluacionesToSupabase(
            supabaseConfig,
            nextExtraEvals
          );
        }
        if (hadStudentOrder && nextStudentOrder) {
          await pushIndicadoresOrdenToSupabase(
            supabaseConfig,
            nextState.indicadoresOrdenPorGrado ?? {},
            nextStudentOrder
          );
        }
        await pushLatestControlLapsosIfReady();
        return { ok: true };
      },
      (res) => res.ok,
      {
        savingMsg: 'Eliminando estudiante...',
        successMsg: 'Guardado correctamente',
        getError: (res) => res.error,
      }
    );
  };

  const totalIndicatorsBankCount = useMemo(
    () =>
      GRADOS_ESCOLARES.reduce(
        (sum, g) => sum + (gradeIndicatorsBank[g]?.length ?? 0),
        0
      ),
    [gradeIndicatorsBank]
  );

  const handleClearDatabase = async (options: {
    includeMaestras: boolean;
  }): Promise<{ ok: boolean; message: string }> => {
    if (!isSuperAdminSession(session)) {
      return {
        ok: false,
        message: 'Solo el Superadministrador puede vaciar la base de datos.',
      };
    }

    if (supabaseReady) {
      const res = await clearDatabaseInSupabase(supabaseConfig, options);
      if (!res.ok) {
        return {
          ok: false,
          message:
            res.error ?? 'No se pudo vaciar la base de datos en Supabase.',
        };
      }
    }

    const emptyBank = Object.fromEntries(
      GRADOS_ESCOLARES.map((g) => [g, []])
    ) as Partial<Record<GradoEscolar, IndicadorBase[]>>;

    const prev = schoolStateRef.current;
    const nextState: SchoolDatabaseState = {
      ...prev,
      estudiantes: [],
      boletas: [],
      indicadoresBanco: emptyBank,
      indicadoresOrdenPorGrado: {},
      indicadoresOrdenPorEstudiante: {},
      extraacademicaIndicadoresBanco: {},
      extraacademicaEvaluaciones: {},
      instrumentosEvaluacion: [],
      auditoriaActualizaciones: {},
      maestras: options.includeMaestras ? [] : prev.maestras,
      profesoresExtraacademica: options.includeMaestras
        ? []
        : prev.profesoresExtraacademica ?? [],
      supervisores: options.includeMaestras ? [] : prev.supervisores ?? [],
      administradores: options.includeMaestras ? [] : prev.administradores ?? [],
    };
    schoolStateRef.current = nextState;
    setSchoolState(nextState);

    return {
      ok: true,
      message: 'Base de datos vaciada correctamente.',
    };
  };

  const handleSaveInstrumentoEvaluacion = async (
    instrumento: InstrumentoEvaluacion
  ): Promise<{ ok: boolean; missingTable?: boolean; error?: string }> => {
    if (!isSuperAdminSession(session)) {
      return {
        ok: false,
        error: 'Solo el Superadministrador puede crear o editar instrumentos.',
      };
    }

    const prev = schoolStateRef.current;
    const current = prev.instrumentosEvaluacion ?? [];
    const exists = current.some((i) => i.id === instrumento.id);
    const nextInstrumentos = exists
      ? current.map((i) => (i.id === instrumento.id ? instrumento : i))
      : [instrumento, ...current];
    const nextSnapshot: SchoolDatabaseState = {
      ...prev,
      instrumentosEvaluacion: nextInstrumentos,
    };
    schoolStateRef.current = nextSnapshot;
    setSchoolState(nextSnapshot);
    saveLocalSchoolState(nextSnapshot);

    return runTrackedSave(
      async (): Promise<{ ok: boolean; missingTable?: boolean; error?: string }> => {
        if (!supabaseReady) return { ok: true };
        return pushInstrumentoEvaluacion(supabaseConfig, instrumento);
      },
      (res) => res.ok,
      {
        savingMsg: 'Guardando instrumento...',
        successMsg: 'Guardado correctamente',
        getError: (res) => res.error,
      }
    );
  };

  const handleDeleteInstrumentoEvaluacion = async (
    id: string
  ): Promise<{ ok: boolean; missingTable?: boolean; error?: string }> => {
    if (!isSuperAdminSession(session)) {
      return {
        ok: false,
        error: 'Solo el Superadministrador puede eliminar instrumentos.',
      };
    }

    const prev = schoolStateRef.current;
    const nextInstrumentos = (prev.instrumentosEvaluacion ?? []).filter(
      (i) => i.id !== id
    );
    const nextSnapshot: SchoolDatabaseState = {
      ...prev,
      instrumentosEvaluacion: nextInstrumentos,
    };
    schoolStateRef.current = nextSnapshot;
    setSchoolState(nextSnapshot);
    saveLocalSchoolState(nextSnapshot);

    return runTrackedSave(
      async (): Promise<{ ok: boolean; missingTable?: boolean; error?: string }> => {
        if (!supabaseReady) return { ok: true };
        return removeInstrumentoEvaluacionFromSupabase(supabaseConfig, id);
      },
      (res) => res.ok,
      {
        savingMsg: 'Eliminando instrumento...',
        successMsg: 'Guardado correctamente',
        getError: (res) => res.error,
      }
    );
  };

  const handleSyncDatabaseBeforeCheck = useCallback(async (): Promise<boolean> => {
    if (!supabaseReady) return true;
    const res = await fetchSchoolStateFromSupabase(
      supabaseConfig,
      starterTemplates[0]
    );
    if (res.ok && res.state) {
      const fetched = res.state;
      setSchoolState((prev) => {
        const isRemoteEmpty =
          fetched.estudiantes.length === 0 &&
          fetched.boletas.length === 0 &&
          fetched.maestras.length === 0;
        const next = reconcileBoletasWithIndicadoresBanco(
          migrateLegacySchoolState(
            {
              ...fetched,
              indicadoresBanco:
                fetched.indicadoresBanco !== undefined
                  ? fetched.indicadoresBanco
                  : fetched.boletas.length === 0
                    ? {}
                    : undefined,
              profesoresExtraacademica:
                fetched.profesoresExtraacademica !== undefined
                  ? fetched.profesoresExtraacademica
                  : isRemoteEmpty
                    ? []
                    : prev.profesoresExtraacademica ?? [],
              supervisores:
                fetched.supervisores !== undefined
                  ? fetched.supervisores
                  : isRemoteEmpty
                    ? []
                    : prev.supervisores ?? [],
              administradores:
                fetched.administradores !== undefined
                  ? fetched.administradores
                  : isRemoteEmpty
                    ? []
                    : prev.administradores ?? [],
              extraacademicaIndicadoresBanco:
                fetched.extraacademicaIndicadoresBanco !== undefined
                  ? fetched.extraacademicaIndicadoresBanco
                  : fetched.estudiantes.length === 0 && fetched.boletas.length === 0
                    ? {}
                    : prev.extraacademicaIndicadoresBanco ?? {},
              extraacademicaEvaluaciones:
                fetched.extraacademicaEvaluaciones !== undefined
                  ? fetched.extraacademicaEvaluaciones
                  : fetched.estudiantes.length === 0 && fetched.boletas.length === 0
                    ? {}
                    : prev.extraacademicaEvaluaciones ?? {},
              indicadoresOrdenPorGrado:
                fetched.indicadoresOrdenPorGrado !== undefined
                  ? fetched.indicadoresOrdenPorGrado
                  : isRemoteEmpty
                    ? {}
                    : prev.indicadoresOrdenPorGrado ?? {},
              indicadoresOrdenPorEstudiante:
                fetched.indicadoresOrdenPorEstudiante !== undefined
                  ? fetched.indicadoresOrdenPorEstudiante
                  : isRemoteEmpty
                    ? {}
                    : prev.indicadoresOrdenPorEstudiante ?? {},
              instrumentosEvaluacion:
                fetched.instrumentosEvaluacion !== undefined
                  ? fetched.instrumentosEvaluacion
                  : prev.instrumentosEvaluacion ?? [],
              auditoriaActualizaciones:
                fetched.auditoriaActualizaciones !== undefined
                  ? fetched.auditoriaActualizaciones
                  : isRemoteEmpty
                    ? {}
                    : prev.auditoriaActualizaciones ?? {},
              controlPeriodosLapsos:
                fetched.controlPeriodosLapsos ?? prev.controlPeriodosLapsos,
              historialPeriodos:
                fetched.historialPeriodos !== undefined
                  ? fetched.historialPeriodos
                  : prev.historialPeriodos ?? [],
            },
            starterTemplates[0]
          )
        );
        schoolStateRef.current = next;
        return next;
      });
      return true;
    }
    return false;
  }, [supabaseReady, supabaseConfig, starterTemplates]);

  const handleBatchImportPdfRosters = async (
    payload: BatchPdfImportPayload,
    onProgress?: (progress: BatchImportProgress) => void
  ): Promise<BatchImportResult> => {
    if (!hasAdminAccess(session)) {
      return {
        addedCount: 0,
        updatedCount: 0,
        skippedCount: 0,
        teachersUpdated: 0,
        dbPersisted: false,
        dbError: 'Solo Superadministrador o Administrador puede importar nóminas.',
      };
    }

    const now = new Date().toISOString();
    let addedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    let teachersUpdated = 0;

    const nextPlantel: ConfiguracionPlantel = {
      ...schoolState.configuracionPlantel,
      ...(payload.updateAnioEscolar && payload.targetAnioEscolar
        ? { anioEscolar: payload.targetAnioEscolar }
        : {}),
      ...(payload.updatePlantelInfo && payload.targetPlantelNombre
        ? { nombrePlantel: payload.targetPlantelNombre }
        : {}),
      ...(payload.updatePlantelInfo && payload.targetPlantelCodigo
        ? { codigoPlantel: payload.targetPlantelCodigo }
        : {}),
      updatedAt: now,
    };

    const nextMaestras = [...schoolState.maestras];
    const nextEstudiantes = [...schoolState.estudiantes];
    const nextBoletas = [...schoolState.boletas];
    const touchedStudentsAndBoletas: Array<{ est: Estudiante; bol: BoletaInforme }> = [];
    const touchedTeachersById = new Map<string, Maestra>();

    // Índices para verificar existencia en la BD (cédula >= 5 dígitos o nombre completo normalizado)
    const indexByCedula = new Map<string, number>();
    const indexByName = new Map<string, number>();
    nextEstudiantes.forEach((est, idx) => {
      const ced = normalizeImportDigits(est.cedulaEscolar);
      if (ced.length >= 5) {
        indexByCedula.set(ced, idx);
      }
      const nameKey = normalizeImportFullNameKey(est.nombres, est.apellidos);
      if (nameKey !== '::') {
        indexByName.set(nameKey, idx);
      }
    });

    const sortedRosters = [...payload.rosters].sort((a, b) => {
      const gDiff = getGradoOrderIndex(a.grado) - getGradoOrderIndex(b.grado);
      if (gDiff !== 0) return gDiff;
      return a.seccion.localeCompare(b.seccion, 'es', { sensitivity: 'base' });
    });

    for (const roster of sortedRosters) {
      const rawTeacherName = roster.docenteNombre.trim();
      const isInicialRoster = isInicialNivel(roster.grado);

      const findGradeTeacherIdx = (onlyActive: boolean): number =>
        nextMaestras.findIndex((m) => {
          if (onlyActive && !m.activa) return false;
          const grados = getMaestraGrados(m);
          return isInicialRoster
            ? grados.some((g) => isInicialNivel(g))
            : grados.includes(roster.grado);
        });

      const existingTeacherIdx =
        findGradeTeacherIdx(true) !== -1
          ? findGradeTeacherIdx(true)
          : findGradeTeacherIdx(false);

      const fallbackTeacherName = isInicialRoster
        ? 'Docente Educación Inicial'
        : `Docente ${roster.grado}`;

      let resolvedTeacherName = rawTeacherName;

      if (existingTeacherIdx !== -1) {
        const existingTeacher = nextMaestras[existingTeacherIdx];
        resolvedTeacherName =
          rawTeacherName ||
          existingTeacher.nombre.trim() ||
          fallbackTeacherName;

        const desiredGrados = isInicialRoster
          ? [...INICIAL_NIVELES]
          : parseGradosField(existingTeacher.grados, existingTeacher.grado);
        if (!isInicialRoster && !desiredGrados.includes(roster.grado)) {
          desiredGrados.push(roster.grado);
        }

        const requestedUser = roster.docenteUsuario
          ? normalizeTeacherUsername(roster.docenteUsuario)
          : normalizeTeacherUsername(existingTeacher.usuario);
        const takenByOther = nextMaestras.some(
          (m, idx) =>
            idx !== existingTeacherIdx &&
            normalizeTeacherUsername(m.usuario) === requestedUser
        );
        const activeAdminUser =
          schoolStateRef.current.configuracionPlantel.usuarioAdmin;
        const resolvedUser =
          requestedUser &&
          requestedUser.length >= 3 &&
          !isReservedAdminUsername(requestedUser, activeAdminUser) &&
          !takenByOther
            ? requestedUser
            : suggestUniqueTeacherUsername(
                resolvedTeacherName,
                existingTeacher.grado,
                nextMaestras,
                existingTeacher.id,
                activeAdminUser
              );

        const needsUpdate =
          existingTeacher.nombre !== resolvedTeacherName ||
          !existingTeacher.activa ||
          existingTeacher.usuario !== resolvedUser ||
          (isInicialRoster &&
            (!existingTeacher.grados || existingTeacher.grados.length < 3)) ||
          desiredGrados.length !== (existingTeacher.grados?.length ?? 0);

        if (needsUpdate) {
          const updatedTeacher: Maestra = {
            ...existingTeacher,
            nombre: resolvedTeacherName,
            usuario: resolvedUser,
            activa: true,
            grados: desiredGrados,
          };
          nextMaestras[existingTeacherIdx] = updatedTeacher;
          if (!touchedTeachersById.has(updatedTeacher.id)) {
            teachersUpdated += 1;
          }
          touchedTeachersById.set(updatedTeacher.id, updatedTeacher);
        }
      } else {
        resolvedTeacherName = rawTeacherName || fallbackTeacherName;

        const requestedUser = roster.docenteUsuario
          ? normalizeTeacherUsername(roster.docenteUsuario)
          : '';
        const taken = nextMaestras.some(
          (m) => normalizeTeacherUsername(m.usuario) === requestedUser
        );
        const activeAdminUser =
          schoolStateRef.current.configuracionPlantel.usuarioAdmin;
        const candidateUser =
          requestedUser &&
          requestedUser.length >= 3 &&
          !isReservedAdminUsername(requestedUser, activeAdminUser) &&
          !taken
            ? requestedUser
            : suggestUniqueTeacherUsername(
                resolvedTeacherName,
                roster.grado,
                nextMaestras,
                undefined,
                activeAdminUser
              );

        const newTeacher: Maestra = {
          id: `maestra_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          nombre: resolvedTeacherName,
          grado: isInicialRoster ? '1er Nivel' : roster.grado,
          grados: isInicialRoster ? [...INICIAL_NIVELES] : [roster.grado],
          usuario: candidateUser,
          activa: true,
          createdAt: now,
        };
        nextMaestras.push(newTeacher);
        touchedTeachersById.set(newTeacher.id, newTeacher);
        teachersUpdated += 1;
      }

      const gradeSampleBoleta = nextBoletas.find((b) => b.grado === roster.grado);
      const activeBank = gradeIndicatorsBank[roster.grado] ?? [];

      for (const st of roster.students) {
        if (!st.selected) continue;

        const cleanCedula = st.cedula.trim();
        const cedDigits = normalizeImportDigits(cleanCedula);
        const normFullName = normalizeImportFullNameKey(st.nombres, st.apellidos);

        const matchIdx =
          (cedDigits.length >= 5 ? indexByCedula.get(cedDigits) : undefined) ??
          (normFullName !== '::' ? indexByName.get(normFullName) : undefined);

        if (matchIdx !== undefined) {
          // Ya existe en la base de datos (o ya fue registrado en otro PDF de este lote)
          if (payload.duplicateMode === 'skip') {
            skippedCount += 1;
            continue;
          }

          const existingEst = nextEstudiantes[matchIdx];
          const updatedEst: Estudiante = {
            ...existingEst,
            grado: roster.grado,
            tipoCedula: st.tipoCedula,
            cedulaEscolar: cleanCedula || existingEst.cedulaEscolar,
            seccion: roster.seccion.trim() || existingEst.seccion || 'A',
            sexo: st.sexo || existingEst.sexo,
            edad: st.edad ?? existingEst.edad,
            nombres: st.nombres.trim() || existingEst.nombres,
            apellidos: st.apellidos.trim() || existingEst.apellidos,
            lugarNacimiento: st.lugarNacimiento.trim() || existingEst.lugarNacimiento,
            fechaNacimiento: st.fechaNacimiento.trim() || existingEst.fechaNacimiento,
            representante: st.representante.trim() || existingEst.representante,
          };
          nextEstudiantes[matchIdx] = updatedEst;

          const bolIdx = nextBoletas.findIndex((b) => b.estudianteId === existingEst.id);
          if (bolIdx !== -1) {
            const updatedBol: BoletaInforme = {
              ...nextBoletas[bolIdx],
              grado: roster.grado,
              docenteNombre: rawTeacherName || resolvedTeacherName || nextBoletas[bolIdx].docenteNombre,
              updatedAt: now,
            };
            nextBoletas[bolIdx] = updatedBol;
            touchedStudentsAndBoletas.push({ est: updatedEst, bol: updatedBol });
          }
          updatedCount += 1;
        } else {
          const uid = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          const newEst: Estudiante = {
            id: `est_${uid}`,
            grado: roster.grado,
            tipoCedula: st.tipoCedula,
            cedulaEscolar: cleanCedula,
            seccion: roster.seccion.trim() || 'A',
            sexo: st.sexo,
            edad: st.edad,
            nombres: st.nombres.trim(),
            apellidos: st.apellidos.trim(),
            lugarNacimiento: st.lugarNacimiento.trim() || 'Por definir',
            fechaNacimiento: st.fechaNacimiento.trim(),
            representante: st.representante.trim(),
            createdAt: now,
          };
          const newBol: BoletaInforme = {
            id: `bol_${uid}`,
            estudianteId: newEst.id,
            grado: roster.grado,
            titulo:
              gradeSampleBoleta?.titulo ??
              (isInicialRoster
                ? 'INFORME PEDAGÓGICO – EDUCACIÓN INICIAL'
                : 'INFORME PEDAGÓGICO – EDUCACIÓN PRIMARIA'),
            docenteNombre: resolvedTeacherName,
            fechaEntrega: gradeSampleBoleta?.fechaEntrega ?? '12/12/2025',
            proyectoAprendizaje:
              gradeSampleBoleta?.proyectoAprendizaje ??
              'La comunidad de amigos de Jesús: Viviendo la empatía y el buen trato.',
            indicadores: activeBank
              .filter((base) => doesIndicatorApplyToStudent(base, newEst.id))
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
          const insertedIdx = nextEstudiantes.length;
          nextEstudiantes.push(newEst);
          nextBoletas.push(newBol);
          if (cedDigits.length >= 5) {
            indexByCedula.set(cedDigits, insertedIdx);
          }
          if (normFullName !== '::') {
            indexByName.set(normFullName, insertedIdx);
          }
          touchedStudentsAndBoletas.push({ est: newEst, bol: newBol });
          addedCount += 1;
        }
      }
    }

    // Reconciliar automáticamente cualquier maestra registrada sin usuario o grado con alumnos sin cuenta docente
    const reconciled = reconcileAndRepairMaestras(
      nextMaestras,
      nextBoletas,
      nextEstudiantes
    );
    for (const repairedTeacher of reconciled.touchedMaestras) {
      if (!touchedTeachersById.has(repairedTeacher.id)) {
        teachersUpdated += 1;
      }
      touchedTeachersById.set(repairedTeacher.id, repairedTeacher);
    }

    const sortedMaestras = reconciled.maestras;
    const sortedEstudiantes = [...nextEstudiantes].sort(
      compareEstudiantesByGradoAndName
    );

    const importActor = buildAuditActor('Importación PDF (Nóminas)');
    const nextEstAudit = {
      ...(schoolStateRef.current.auditoriaActualizaciones?.estudiantes ?? {}),
    };
    const nextBolAudit = {
      ...(schoolStateRef.current.auditoriaActualizaciones?.boletas ?? {}),
    };
    const nextMaeAudit = {
      ...(schoolStateRef.current.auditoriaActualizaciones?.maestras ?? {}),
    };
    if (importActor) {
      touchedStudentsAndBoletas.forEach(({ est }) => {
        nextEstAudit[est.id] = importActor;
        nextBolAudit[est.id] = importActor;
      });
      touchedTeachersById.forEach((m) => {
        nextMaeAudit[m.id] = importActor;
      });
    }

    const nextSchoolState: SchoolDatabaseState = {
      ...schoolStateRef.current,
      configuracionPlantel: nextPlantel,
      maestras: sortedMaestras,
      estudiantes: sortedEstudiantes,
      boletas: nextBoletas,
      ...(importActor
        ? {
            auditoriaActualizaciones: {
              ...(schoolStateRef.current.auditoriaActualizaciones ?? {}),
              ...(payload.updateAnioEscolar || payload.updatePlantelInfo
                ? { plantel: importActor }
                : {}),
              estudiantes: nextEstAudit,
              boletas: nextBolAudit,
              maestras: nextMaeAudit,
            },
          }
        : {}),
    };

    schoolStateRef.current = nextSchoolState;
    setSchoolState(nextSchoolState);
    saveLocalSchoolState(nextSchoolState);

    const allTouchedTeachers = Array.from(touchedTeachersById.values());
    const touchedStudentsOnly = touchedStudentsAndBoletas.map((pair) => pair.est);
    const touchedBoletasOnly = touchedStudentsAndBoletas.map((pair) => pair.bol);

    if (supabaseReady) {
      onProgress?.({
        phase: 'preparando',
        label: `Conectando con la base de datos (${touchedStudentsOnly.length} alumno(s) y ${allTouchedTeachers.length} maestra(s))...`,
        current: 0,
        total: touchedStudentsOnly.length,
        percent: 5,
      });

      const persistRes = await persistBatchImportToSupabase(
        supabaseConfig,
        {
          plantel:
            payload.updateAnioEscolar || payload.updatePlantelInfo
              ? nextPlantel
              : undefined,
          maestras: allTouchedTeachers,
          estudiantes: touchedStudentsOnly,
          boletas: touchedBoletasOnly,
        },
        onProgress
      );

      if (!persistRes.ok) {
        return {
          addedCount,
          updatedCount,
          skippedCount,
          teachersUpdated,
          dbPersisted: false,
          verifiedCount: persistRes.verifiedEstudiantesCount,
          expectedSavedCount: touchedStudentsOnly.length,
          dbError:
            persistRes.error ??
            'No se pudo confirmar el guardado completo en Supabase.',
        };
      }

      await pushLatestAuditoriaIfReady();

      return {
        addedCount,
        updatedCount,
        skippedCount,
        teachersUpdated,
        dbPersisted: true,
        verifiedCount:
          persistRes.verifiedEstudiantesCount ?? touchedStudentsOnly.length,
        expectedSavedCount: touchedStudentsOnly.length,
      };
    }

    onProgress?.({
      phase: 'verificando',
      label: `Verificación local completada (${touchedStudentsOnly.length} registro(s) guardados).`,
      current: touchedStudentsOnly.length,
      total: touchedStudentsOnly.length,
      percent: 100,
    });

    return {
      addedCount,
      updatedCount,
      skippedCount,
      teachersUpdated,
      dbPersisted: true,
      verifiedCount: touchedStudentsOnly.length,
      expectedSavedCount: touchedStudentsOnly.length,
    };
  };

  // Manejadores del editor de plantilla (solo Administrador)
  const handleUpdateTextStyle = (patch: Partial<TextStyle>) => {
    if (!selectedElement) return;
    if (selectedElement.type === 'text') {
      handleUpdateElement(selectedElement.id, {
        textStyle: { ...selectedElement.textStyle, ...patch },
      });
      return;
    }
    if (
      selectedElement.type === 'table' &&
      selectedCell &&
      selectedCell.elementId === selectedElement.id
    ) {
      const nextCells = selectedElement.cells.map((row, rIdx) =>
        row.map((cell, cIdx) =>
          rIdx === selectedCell.row && cIdx === selectedCell.col
            ? { ...cell, textStyle: { ...cell.textStyle, ...patch } }
            : cell
        )
      );
      handleUpdateElement(selectedElement.id, { cells: nextCells });
    }
  };

  const handleUpdateFillColor = (color: string | null) => {
    if (!selectedElement) return;
    if (selectedElement.type === 'text') {
      handleUpdateElement(selectedElement.id, {
        appearance: { ...selectedElement.appearance, fillColor: color },
      });
    } else if (selectedElement.type === 'rect') {
      handleUpdateElement(selectedElement.id, { fillColor: color });
    } else if (
      selectedElement.type === 'table' &&
      selectedCell &&
      selectedCell.elementId === selectedElement.id
    ) {
      const nextCells = selectedElement.cells.map((row, rIdx) =>
        row.map((cell, cIdx) =>
          rIdx === selectedCell.row && cIdx === selectedCell.col
            ? { ...cell, fillColor: color }
            : cell
        )
      );
      handleUpdateElement(selectedElement.id, { cells: nextCells });
    }
  };

  const getNextInsertYMm = (fallbackTopMm: number): number => {
    if (selectedElement) {
      return roundMm(
        selectedElement.yMm + getElementVisualHeightMm(selectedElement) + 1.5
      );
    }
    if (doc.elements.length === 0) {
      return roundMm(fallbackTopMm);
    }
    const maxBottom = doc.elements.reduce(
      (maxB, el) => Math.max(maxB, el.yMm + getElementVisualHeightMm(el)),
      fallbackTopMm
    );
    return roundMm(maxBottom + 1.5);
  };

  const handleInsertText = () => {
    const id = `txt_${Date.now()}`;
    const newEl: TextElement = {
      id,
      type: 'text',
      name: 'Cuadro de texto',
      xMm: doc.page.margins.left,
      yMm: getNextInsertYMm(doc.page.margins.top),
      widthMm: 85,
      heightMm: 16,
      content: 'Escribe aquí o inserta un {{campo}}',
      textStyle: makeDefaultTextStyle(),
      appearance: {
        fillColor: null,
        borderColor: '#CBD5E1',
        borderWidthMm: 0,
        paddingMm: 1.5,
      },
    };
    applyDocWithHistory((prev) => ({
      ...prev,
      elements: [...prev.elements, newEl],
    }));
    setSelectedId(id);
    setSelectedCell(null);
  };

  const handleInsertImage = () => {
    const id = `img_${Date.now()}`;
    const newEl: ImageElement = {
      id,
      type: 'image',
      name: 'Imagen',
      xMm: doc.page.margins.left,
      yMm: getNextInsertYMm(doc.page.margins.top),
      widthMm: 36,
      heightMm: 28,
      src: '',
      phpPathOverride: '{{logo_ruta}}',
      imageFormat: 'AUTO',
      preserveAspectRatio: true,
      borderColor: '#CBD5E1',
      borderWidthMm: 0,
    };
    applyDocWithHistory((prev) => ({
      ...prev,
      elements: [...prev.elements, newEl],
    }));
    setSelectedId(id);
    setSelectedCell(null);
  };

  const handleInsertTable = () => {
    const id = `tbl_${Date.now()}`;
    const makeCell = (r: number, c: number, text: string, header = false): TableCell => ({
      id: `${id}_r${r}c${c}`,
      content: text,
      textStyle: makeDefaultTextStyle({
        bold: header,
        color: header ? '#FFFFFF' : '#0F172A',
        fontSizePt: 9.5,
        lineHeightMm: 4.8,
      }),
      fillColor: header ? '#1E3A8A' : null,
    });

    const newEl: TableElement = {
      id,
      type: 'table',
      name: 'Tabla',
      xMm: doc.page.margins.left,
      yMm: getNextInsertYMm(doc.page.margins.top + 30),
      widthMm: 150,
      heightMm: 25,
      columnWidthsMm: [60, 45, 45],
      rowHeightsMm: [9, 8, 8],
      borderColor: '#CBD5E1',
      borderWidthMm: 0.3,
      cellPaddingMm: 2,
      cells: [
        [
          makeCell(0, 0, 'Área', true),
          makeCell(0, 1, 'Indicador', true),
          makeCell(0, 2, 'Evaluación', true),
        ],
        [
          makeCell(1, 0, '{{indicador_1_area}}'),
          makeCell(1, 1, '{{indicador_1_desc}}'),
          makeCell(1, 2, '{{indicador_1_nivel}}'),
        ],
        [
          makeCell(2, 0, '{{indicador_2_area}}'),
          makeCell(2, 1, '{{indicador_2_desc}}'),
          makeCell(2, 2, '{{indicador_2_nivel}}'),
        ],
      ],
    };
    applyDocWithHistory((prev) => ({
      ...prev,
      elements: [...prev.elements, newEl],
    }));
    setSelectedId(id);
    setSelectedCell({ elementId: id, row: 0, col: 0 });
  };

  const handleInsertLine = () => {
    const id = `ln_${Date.now()}`;
    const newEl: ShapeElement = {
      id,
      type: 'line',
      name: 'Línea divisoria',
      xMm: doc.page.margins.left,
      yMm: getNextInsertYMm(doc.page.margins.top + 25),
      widthMm: 140,
      heightMm: 0.5,
      strokeColor: '#0F172A',
      strokeWidthMm: 0.5,
      fillColor: null,
    };
    applyDocWithHistory((prev) => ({
      ...prev,
      elements: [...prev.elements, newEl],
    }));
    setSelectedId(id);
    setSelectedCell(null);
  };

  const handleInsertRect = () => {
    const id = `rect_${Date.now()}`;
    const newEl: ShapeElement = {
      id,
      type: 'rect',
      name: 'Recuadro',
      xMm: doc.page.margins.left,
      yMm: getNextInsertYMm(doc.page.margins.top + 15),
      widthMm: 90,
      heightMm: 30,
      strokeColor: '#334155',
      strokeWidthMm: 0.4,
      fillColor: null,
    };
    applyDocWithHistory((prev) => ({
      ...prev,
      elements: [...prev.elements, newEl],
    }));
    setSelectedId(id);
    setSelectedCell(null);
  };

  const handleInsertDynamicField = (fieldName: string) => {
    const token = `{{${fieldName}}}`;

    if (selectedElement?.type === 'text') {
      const separator =
        selectedElement.content.endsWith(' ') || selectedElement.content === ''
          ? ''
          : ' ';
      handleUpdateElement(selectedElement.id, {
        content: `${selectedElement.content}${separator}${token}`,
      });
      return;
    }

    if (
      selectedElement?.type === 'table' &&
      selectedCell &&
      selectedCell.elementId === selectedElement.id
    ) {
      const currentCell = selectedElement.cells[selectedCell.row]?.[selectedCell.col];
      if (currentCell) {
        const nextCells = selectedElement.cells.map((row, rIdx) =>
          row.map((cell, cIdx) =>
            rIdx === selectedCell.row && cIdx === selectedCell.col
              ? { ...cell, content: token }
              : cell
          )
        );
        handleUpdateElement(selectedElement.id, { cells: nextCells });
        return;
      }
    }

    const id = `fld_${Date.now()}`;
    const newEl: TextElement = {
      id,
      type: 'text',
      name: `Campo ${fieldName}`,
      xMm: doc.page.margins.left,
      yMm: getNextInsertYMm(doc.page.margins.top),
      widthMm: 70,
      heightMm: 10,
      content: token,
      textStyle: makeDefaultTextStyle(),
      appearance: {
        fillColor: null,
        borderColor: '#CBD5E1',
        borderWidthMm: 0,
        paddingMm: 1,
      },
    };
    applyDocWithHistory((prev) => ({
      ...prev,
      elements: [...prev.elements, newEl],
    }));
    setSelectedId(id);
    setSelectedCell(null);
  };

  const handleModifyTableStructure = (
    tableId: string,
    action: 'addRow' | 'removeRow' | 'addCol' | 'removeCol'
  ) => {
    const table = doc.elements.find((el) => el.id === tableId) as TableElement | undefined;
    if (!table) return;

    if (action === 'addRow') {
      const colCount = table.columnWidthsMm.length;
      const newRowIndex = table.cells.length;
      const newRow: TableCell[] = Array.from({ length: colCount }, (_, cIdx) => ({
        id: `${table.id}_r${newRowIndex}c${cIdx}_${Date.now()}`,
        content: '',
        textStyle: makeDefaultTextStyle({ fontSizePt: 9.5, lineHeightMm: 4.8 }),
        fillColor: null,
      }));
      const nextRowHeights = [...table.rowHeightsMm, 8];
      handleUpdateElement(tableId, {
        cells: [...table.cells, newRow],
        rowHeightsMm: nextRowHeights,
        heightMm: roundMm(nextRowHeights.reduce((a, b) => a + b, 0)),
      });
    } else if (action === 'removeRow' && table.cells.length > 1) {
      const nextCells = table.cells.slice(0, -1);
      const nextRowHeights = table.rowHeightsMm.slice(0, -1);
      handleUpdateElement(tableId, {
        cells: nextCells,
        rowHeightsMm: nextRowHeights,
        heightMm: roundMm(nextRowHeights.reduce((a, b) => a + b, 0)),
      });
      if (selectedCell && selectedCell.row >= nextCells.length) {
        setSelectedCell({
          elementId: tableId,
          row: nextCells.length - 1,
          col: selectedCell.col,
        });
      }
    } else if (action === 'addCol') {
      const newColIdx = table.columnWidthsMm.length;
      const nextColWidths = [...table.columnWidthsMm, 30];
      const nextCells = table.cells.map((row, rIdx) => [
        ...row,
        {
          id: `${table.id}_r${rIdx}c${newColIdx}_${Date.now()}`,
          content: rIdx === 0 ? `Col ${newColIdx + 1}` : '',
          textStyle: makeDefaultTextStyle({
            fontSizePt: 9.5,
            lineHeightMm: 4.8,
            bold: rIdx === 0,
            color: rIdx === 0 ? '#FFFFFF' : '#0F172A',
          }),
          fillColor: rIdx === 0 ? '#1E3A8A' : null,
        },
      ]);
      handleUpdateElement(tableId, {
        cells: nextCells,
        columnWidthsMm: nextColWidths,
        widthMm: roundMm(nextColWidths.reduce((a, b) => a + b, 0)),
      });
    } else if (action === 'removeCol' && table.columnWidthsMm.length > 1) {
      const nextColWidths = table.columnWidthsMm.slice(0, -1);
      const nextCells = table.cells.map((row) => row.slice(0, -1));
      handleUpdateElement(tableId, {
        cells: nextCells,
        columnWidthsMm: nextColWidths,
        widthMm: roundMm(nextColWidths.reduce((a, b) => a + b, 0)),
      });
      if (selectedCell && selectedCell.col >= nextColWidths.length) {
        setSelectedCell({
          elementId: tableId,
          row: selectedCell.row,
          col: nextColWidths.length - 1,
        });
      }
    }
  };

  const handleUpdateTableCellContent = (
    tableId: string,
    row: number,
    col: number,
    content: string
  ) => {
    setDoc((prev) => ({
      ...prev,
      elements: prev.elements.map((el) => {
        if (el.id !== tableId || el.type !== 'table') return el;
        return {
          ...el,
          cells: el.cells.map((r, rIdx) =>
            r.map((cell, cIdx) =>
              rIdx === row && cIdx === col ? { ...cell, content } : cell
            )
          ),
        };
      }),
    }));
  };

  const handleUpdateTableColWidth = (tableId: string, col: number, widthMm: number) => {
    const table = doc.elements.find((el) => el.id === tableId) as TableElement | undefined;
    if (!table) return;
    const nextColWidths = table.columnWidthsMm.map((w, idx) => (idx === col ? widthMm : w));
    const nextTable: TableElement = {
      ...table,
      columnWidthsMm: nextColWidths,
    };
    handleUpdateElement(tableId, {
      columnWidthsMm: nextColWidths,
      widthMm: roundMm(getTableTotalWidthMm(nextTable)),
    });
  };

  const handleUpdateTableCellWidth = (
    tableId: string,
    row: number,
    col: number,
    widthMm: number | null
  ) => {
    const table = doc.elements.find((el) => el.id === tableId) as TableElement | undefined;
    if (!table) return;
    const nextCells = table.cells.map((r, rIdx) =>
      r.map((cell, cIdx) => {
        if (rIdx !== row || cIdx !== col) return cell;
        if (widthMm === null) {
          const { widthMm: _removed, ...rest } = cell;
          return rest;
        }
        return { ...cell, widthMm: roundMm(Math.max(4, widthMm)) };
      })
    );
    const nextTable: TableElement = {
      ...table,
      cells: nextCells,
    };
    handleUpdateElement(tableId, {
      cells: nextCells,
      widthMm: roundMm(getTableTotalWidthMm(nextTable)),
    });
  };

  const handleUpdateTableRowHeight = (tableId: string, row: number, heightMm: number) => {
    const table = doc.elements.find((el) => el.id === tableId) as TableElement | undefined;
    if (!table) return;
    const nextRowHeights = table.rowHeightsMm.map((h, idx) => (idx === row ? heightMm : h));
    handleUpdateElement(tableId, {
      rowHeightsMm: nextRowHeights,
      heightMm: roundMm(nextRowHeights.reduce((a, b) => a + b, 0)),
    });
  };

  const handleRepairTables = (onlySelected = false) => {
    applyDocWithHistory((prev) => ({
      ...prev,
      elements: prev.elements.map((el) => {
        if (el.type !== 'table') return el;
        if (onlySelected && selectedElement?.type === 'table' && el.id !== selectedElement.id) {
          return el;
        }
        return {
          ...el,
          ...repairDisorderedTable(el as TableElement, prev.page),
        } as TableElement;
      }),
    }));
  };

  const handleDuplicateElement = (id: string) => {
    const el = doc.elements.find((item) => item.id === id);
    if (!el) return;
    const copy = JSON.parse(JSON.stringify(el)) as CanvasElement;
    copy.id = `${el.type}_${Date.now()}`;
    copy.name = `${el.name} (copia)`;
    copy.xMm = roundMm(el.xMm + 5);
    copy.yMm = roundMm(el.yMm + 5);
    applyDocWithHistory((prev) => ({
      ...prev,
      elements: [...prev.elements, copy],
    }));
    setSelectedId(copy.id);
    setSelectedCell(null);
  };

  const handleMoveLayer = (id: string, direction: 'up' | 'down') => {
    const idx = doc.elements.findIndex((el) => el.id === id);
    if (idx < 0) return;
    const targetIdx = direction === 'up' ? idx + 1 : idx - 1;
    if (targetIdx < 0 || targetIdx >= doc.elements.length) return;
    const next = [...doc.elements];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    applyDocWithHistory((prev) => ({ ...prev, elements: next }));
  };

  const handleChangePaperPreset = (preset: PaperPreset) => {
    const def = PAPER_PRESETS[preset];
    applyDocWithHistory((prev) => ({
      ...prev,
      page: {
        ...prev.page,
        preset,
        customWidthMm: preset === 'personalizado' ? prev.page.customWidthMm : def.widthMm,
        customHeightMm: preset === 'personalizado' ? prev.page.customHeightMm : def.heightMm,
      },
    }));
  };

  const handleChangeOrientation = (orientation: Orientation) => {
    applyDocWithHistory((prev) => ({
      ...prev,
      page: { ...prev.page, orientation },
    }));
  };

  const handleUpdatePage = (patch: Partial<PageConfig>) => {
    applyDocWithHistory((prev) => ({
      ...prev,
      page: { ...prev.page, ...patch },
    }));
  };

  const handleSaveTemplateLocalAndRemote = async () => {
    await runTrackedSave(
      async () => {
        const isStarterId = starterTemplates.some((s) => s.id === doc.id);
        const toSave: TemplateDocument = isStarterId
          ? { ...doc, id: `tpl_${Date.now()}` }
          : doc;
        if (isStarterId) {
          setDoc(toSave);
        }
        saveLocalSchoolState({ ...schoolState, plantillaActiva: toSave });
        saveActiveDocument(toSave);
        const nextList = upsertSavedTemplate(toSave);
        setSavedTemplates(nextList);
        if (supabaseReady) {
          const res = await pushActiveTemplateToSupabase(supabaseConfig, toSave);
          if (!res.ok) {
            const msg = res.error ?? 'No se pudo guardar en Supabase.';
            setTemplateSaveError(msg);
            return { ok: false, error: msg };
          }
          lastRemoteTemplateJsonRef.current = JSON.stringify(toSave);
          setTemplateSaveError(null);
          void fetchAllPlantillasFromSupabase(supabaseConfig).then((listRes) => {
            if (listRes.ok && listRes.plantillas) {
              setRemotePlantillas(listRes.plantillas);
            }
          });
        }
        setJustSaved(true);
        setTimeout(() => setJustSaved(false), 1800);
        return { ok: true };
      },
      (res) => res.ok,
      {
        savingMsg: 'Guardando plantilla...',
        successMsg: 'Guardado correctamente',
        getError: (res) => res.error,
      }
    );
  };

  const handleSaveCurrentAsCopy = () => {
    const copy: TemplateDocument = {
      ...cloneDoc(doc),
      id: `tpl_${Date.now()}`,
      name: `${doc.name} (Copia)`,
    };
    const nextList = upsertSavedTemplate(copy);
    setSavedTemplates(nextList);
    setDoc(copy);
  };

  const handleLoadTemplate = (tpl: TemplateDocument) => {
    const fresh = cloneDoc(tpl);
    setDoc(fresh);
    lastCommittedRef.current = fresh;
    setHistoryPast([]);
    setHistoryFuture([]);
    setSelectedId(fresh.elements[0]?.id ?? null);
    setSelectedCell(null);
    if (supabaseReady) {
      void pushActiveTemplateToSupabase(supabaseConfig, fresh).then((res) => {
        if (res.ok) {
          lastRemoteTemplateJsonRef.current = JSON.stringify(fresh);
          setTemplateSaveError(null);
          void fetchAllPlantillasFromSupabase(supabaseConfig).then((listRes) => {
            if (listRes.ok && listRes.plantillas) {
              setRemotePlantillas(listRes.plantillas);
            }
          });
        } else if (res.error) {
          setTemplateSaveError(res.error);
        }
      });
    }
  };

  const handleCreateBlank = () => {
    const blank = createBlankTemplate('Nueva Plantilla');
    setDoc(blank);
    lastCommittedRef.current = blank;
    setHistoryPast([]);
    setHistoryFuture([]);
    setSelectedId(null);
    setSelectedCell(null);
  };

  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        if (typeof reader.result === 'string') {
          const parsed = JSON.parse(reader.result) as TemplateDocument;
          if (parsed && parsed.page && Array.isArray(parsed.elements)) {
            handleLoadTemplate({
              ...parsed,
              id: parsed.id || `tpl_${Date.now()}`,
            });
          }
        }
      } catch {
        // Ignore malformed JSON gracefully
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleVerifyAndLogin = async (
    rawUsuario: string
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const clean = rawUsuario.trim().toLowerCase();
      const normInput = normalizeTeacherUsername(rawUsuario);

      if (!clean) {
        return {
          ok: false,
          error: 'Ingresa tu credencial para iniciar sesión.',
        };
      }

      const resetSessionWorkspace = (newSession: UserSession) => {
        setSession(newSession);
        setGlobalSearchQuery('');
        setMobileSidebarOpen(false);
        const redirectParam = new URLSearchParams(location.search).get('redirect');
        navigate(sanitizePostLoginRedirect(redirectParam, newSession), {
          replace: true,
        });
      };

      let configuredAdminUser =
        normalizeAdminUsername(
          schoolStateRef.current.configuracionPlantel.usuarioAdmin ?? ''
        ) || DEFAULT_ADMIN_USERNAME;

      if (supabaseReady) {
        const remoteAdminRes = await fetchAdminUsuarioFromSupabase(supabaseConfig);
        if (remoteAdminRes.ok && remoteAdminRes.rowExists) {
          configuredAdminUser = remoteAdminRes.usuarioAdmin;
        }
      }

      const matchesAdmin =
        configuredAdminUser === DEFAULT_ADMIN_USERNAME
          ? normInput === DEFAULT_ADMIN_USERNAME || RESERVED_ADMIN_USERNAMES.has(clean)
          : normInput === configuredAdminUser || clean === configuredAdminUser;

      if (matchesAdmin) {
        let resolvedSessionAdminUser = configuredAdminUser;
        if (supabaseReady) {
          const res = await fetchSchoolStateFromSupabase(
            supabaseConfig,
            starterTemplates[0]
          );
          if (res.remotePlantillas) {
            setRemotePlantillas(res.remotePlantillas);
          }
          if (res.ok && res.state) {
            const fetched = res.state;
            resolvedSessionAdminUser =
              normalizeAdminUsername(
                fetched.configuracionPlantel.usuarioAdmin ?? ''
              ) || configuredAdminUser;
            setSchoolState((prev) => {
              const isRemoteEmpty =
                fetched.estudiantes.length === 0 &&
                fetched.boletas.length === 0 &&
                fetched.maestras.length === 0;
              const next = reconcileBoletasWithIndicadoresBanco(
                migrateLegacySchoolState(
                  {
                    ...fetched,
                    indicadoresBanco:
                      fetched.indicadoresBanco !== undefined
                        ? fetched.indicadoresBanco
                        : fetched.boletas.length === 0
                          ? {}
                          : undefined,
                    administradores:
                      fetched.administradores !== undefined
                        ? fetched.administradores
                        : isRemoteEmpty
                          ? []
                          : prev.administradores ?? [],
                    profesoresExtraacademica:
                      fetched.profesoresExtraacademica !== undefined
                        ? fetched.profesoresExtraacademica
                        : isRemoteEmpty
                          ? []
                          : prev.profesoresExtraacademica ?? [],
                    supervisores:
                      fetched.supervisores !== undefined
                        ? fetched.supervisores
                        : isRemoteEmpty
                          ? []
                          : prev.supervisores ?? [],
                    extraacademicaIndicadoresBanco:
                      fetched.extraacademicaIndicadoresBanco !== undefined
                        ? fetched.extraacademicaIndicadoresBanco
                        : fetched.estudiantes.length === 0 &&
                            fetched.boletas.length === 0
                          ? {}
                          : prev.extraacademicaIndicadoresBanco ?? {},
                    extraacademicaEvaluaciones:
                      fetched.extraacademicaEvaluaciones !== undefined
                        ? fetched.extraacademicaEvaluaciones
                        : fetched.estudiantes.length === 0 &&
                            fetched.boletas.length === 0
                          ? {}
                          : prev.extraacademicaEvaluaciones ?? {},
                    indicadoresOrdenPorGrado:
                      fetched.indicadoresOrdenPorGrado !== undefined
                        ? fetched.indicadoresOrdenPorGrado
                        : isRemoteEmpty
                          ? {}
                          : prev.indicadoresOrdenPorGrado ?? {},
                    indicadoresOrdenPorEstudiante:
                      fetched.indicadoresOrdenPorEstudiante !== undefined
                        ? fetched.indicadoresOrdenPorEstudiante
                        : isRemoteEmpty
                          ? {}
                          : prev.indicadoresOrdenPorEstudiante ?? {},
                    instrumentosEvaluacion:
                      fetched.instrumentosEvaluacion !== undefined
                        ? fetched.instrumentosEvaluacion
                        : prev.instrumentosEvaluacion ?? [],
                    controlPeriodosLapsos:
                      fetched.controlPeriodosLapsos ?? prev.controlPeriodosLapsos,
                    historialPeriodos:
                      fetched.historialPeriodos !== undefined
                        ? fetched.historialPeriodos
                        : prev.historialPeriodos ?? [],
                  },
                  starterTemplates[0]
                )
              );
              schoolStateRef.current = next;
              return next;
            });
          }
        }
        resetSessionWorkspace({
          role: 'superadmin',
          displayName: 'Superadministrador del Plantel',
          usuario: resolvedSessionAdminUser,
          grado: null,
        });
        return { ok: true };
      }

      const matchAdministrador = (
        list: Administrador[]
      ): Administrador | undefined =>
        list.find((a) => {
          const aRaw = a.usuario.trim().toLowerCase();
          const aNorm = normalizeTeacherUsername(a.usuario);
          return aRaw === clean || (Boolean(normInput) && aNorm === normInput);
        });

      let adminCandidates = schoolStateRef.current.administradores ?? [];
      let foundAdministrador = matchAdministrador(adminCandidates);

      if (
        supabaseReady &&
        (!foundAdministrador || !foundAdministrador.activa)
      ) {
        const remoteAdminsRes =
          await fetchAdministradoresFromSupabase(supabaseConfig);
        if (
          remoteAdminsRes.ok &&
          remoteAdminsRes.administradores &&
          remoteAdminsRes.administradores.length > 0
        ) {
          const normalizedAdmins = normalizeExistingAdministradoresSafe(
            remoteAdminsRes.administradores,
            schoolStateRef.current.maestras,
            schoolStateRef.current.profesoresExtraacademica ?? [],
            schoolStateRef.current.supervisores ?? [],
            configuredAdminUser
          );
          adminCandidates = normalizedAdmins;
          foundAdministrador = matchAdministrador(adminCandidates);
          setSchoolState((prev) => ({
            ...prev,
            administradores: normalizedAdmins,
          }));
        }
      }

      if (foundAdministrador) {
        if (!foundAdministrador.activa) {
          return {
            ok: false,
            error: 'Credencial errónea. Verifica e intenta nuevamente.',
          };
        }

        if (supabaseReady) {
          const res = await fetchSchoolStateFromSupabase(
            supabaseConfig,
            starterTemplates[0]
          );
          if (res.remotePlantillas) {
            setRemotePlantillas(res.remotePlantillas);
          }
          if (res.ok && res.state) {
            const fetched = res.state;
            setSchoolState((prev) => {
              const isRemoteEmpty =
                fetched.estudiantes.length === 0 &&
                fetched.boletas.length === 0 &&
                fetched.maestras.length === 0;
              const next = reconcileBoletasWithIndicadoresBanco(
                migrateLegacySchoolState(
                  {
                    ...fetched,
                    indicadoresBanco:
                      fetched.indicadoresBanco !== undefined
                        ? fetched.indicadoresBanco
                        : fetched.boletas.length === 0
                          ? {}
                          : undefined,
                    administradores:
                      fetched.administradores !== undefined
                        ? fetched.administradores
                        : isRemoteEmpty
                          ? []
                          : prev.administradores ?? [],
                    profesoresExtraacademica:
                      fetched.profesoresExtraacademica !== undefined
                        ? fetched.profesoresExtraacademica
                        : isRemoteEmpty
                          ? []
                          : prev.profesoresExtraacademica ?? [],
                    supervisores:
                      fetched.supervisores !== undefined
                        ? fetched.supervisores
                        : isRemoteEmpty
                          ? []
                          : prev.supervisores ?? [],
                    extraacademicaIndicadoresBanco:
                      fetched.extraacademicaIndicadoresBanco !== undefined
                        ? fetched.extraacademicaIndicadoresBanco
                        : fetched.estudiantes.length === 0 &&
                            fetched.boletas.length === 0
                          ? {}
                          : prev.extraacademicaIndicadoresBanco ?? {},
                    extraacademicaEvaluaciones:
                      fetched.extraacademicaEvaluaciones !== undefined
                        ? fetched.extraacademicaEvaluaciones
                        : fetched.estudiantes.length === 0 &&
                            fetched.boletas.length === 0
                          ? {}
                          : prev.extraacademicaEvaluaciones ?? {},
                    indicadoresOrdenPorGrado:
                      fetched.indicadoresOrdenPorGrado !== undefined
                        ? fetched.indicadoresOrdenPorGrado
                        : isRemoteEmpty
                          ? {}
                          : prev.indicadoresOrdenPorGrado ?? {},
                    indicadoresOrdenPorEstudiante:
                      fetched.indicadoresOrdenPorEstudiante !== undefined
                        ? fetched.indicadoresOrdenPorEstudiante
                        : isRemoteEmpty
                          ? {}
                          : prev.indicadoresOrdenPorEstudiante ?? {},
                    instrumentosEvaluacion:
                      fetched.instrumentosEvaluacion !== undefined
                        ? fetched.instrumentosEvaluacion
                        : prev.instrumentosEvaluacion ?? [],
                    controlPeriodosLapsos:
                      fetched.controlPeriodosLapsos ?? prev.controlPeriodosLapsos,
                    historialPeriodos:
                      fetched.historialPeriodos !== undefined
                        ? fetched.historialPeriodos
                        : prev.historialPeriodos ?? [],
                  },
                  starterTemplates[0]
                )
              );
              schoolStateRef.current = next;
              return next;
            });
          }
        }

        resetSessionWorkspace({
          role: 'admin',
          displayName: foundAdministrador.nombre,
          usuario: foundAdministrador.usuario,
          grado: null,
          adminId: foundAdministrador.id,
        });
        return { ok: true };
      }

      const matchTeacher = (list: Maestra[]): Maestra | undefined =>
        list.find((m) => {
          const mRaw = m.usuario.trim().toLowerCase();
          const mNorm = normalizeTeacherUsername(m.usuario);
          return mRaw === clean || (Boolean(normInput) && mNorm === normInput);
        });

      let candidateList = schoolStateRef.current.maestras;
      let found = matchTeacher(candidateList);

      if (supabaseReady && (!found || !found.activa)) {
        const remoteRes = await fetchMaestrasFromSupabase(supabaseConfig);
        if (remoteRes.ok && remoteRes.maestras && remoteRes.maestras.length > 0) {
          const normalizedRemote = normalizeExistingMaestrasSafe(
            remoteRes.maestras,
            configuredAdminUser
          );
          candidateList = normalizedRemote;
          found = matchTeacher(candidateList);
          setSchoolState((prev) => ({ ...prev, maestras: normalizedRemote }));
        }
      }

      if (found) {
        if (!found.activa) {
          return {
            ok: false,
            error: 'Credencial errónea. Verifica e intenta nuevamente.',
          };
        }

        if (supabaseReady) {
          const res = await fetchSchoolStateFromSupabase(
            supabaseConfig,
            starterTemplates[0]
          );
          if (res.ok && res.state) {
            const fetched = res.state;
            setSchoolState((prev) => {
              const isRemoteEmpty =
                fetched.estudiantes.length === 0 &&
                fetched.boletas.length === 0 &&
                fetched.maestras.length === 0;
              const next = reconcileBoletasWithIndicadoresBanco(
                migrateLegacySchoolState(
                  {
                    ...fetched,
                    indicadoresBanco:
                      fetched.indicadoresBanco !== undefined
                        ? fetched.indicadoresBanco
                        : fetched.boletas.length === 0
                          ? {}
                          : undefined,
                    administradores:
                      fetched.administradores !== undefined
                        ? fetched.administradores
                        : isRemoteEmpty
                          ? []
                          : prev.administradores ?? [],
                    profesoresExtraacademica:
                      fetched.profesoresExtraacademica !== undefined
                        ? fetched.profesoresExtraacademica
                        : isRemoteEmpty
                          ? []
                          : prev.profesoresExtraacademica ?? [],
                    supervisores:
                      fetched.supervisores !== undefined
                        ? fetched.supervisores
                        : isRemoteEmpty
                          ? []
                          : prev.supervisores ?? [],
                    extraacademicaIndicadoresBanco:
                      fetched.extraacademicaIndicadoresBanco !== undefined
                        ? fetched.extraacademicaIndicadoresBanco
                        : fetched.estudiantes.length === 0 &&
                            fetched.boletas.length === 0
                          ? {}
                          : prev.extraacademicaIndicadoresBanco ?? {},
                    extraacademicaEvaluaciones:
                      fetched.extraacademicaEvaluaciones !== undefined
                        ? fetched.extraacademicaEvaluaciones
                        : fetched.estudiantes.length === 0 &&
                            fetched.boletas.length === 0
                          ? {}
                          : prev.extraacademicaEvaluaciones ?? {},
                    indicadoresOrdenPorGrado:
                      fetched.indicadoresOrdenPorGrado !== undefined
                        ? fetched.indicadoresOrdenPorGrado
                        : isRemoteEmpty
                          ? {}
                          : prev.indicadoresOrdenPorGrado ?? {},
                    indicadoresOrdenPorEstudiante:
                      fetched.indicadoresOrdenPorEstudiante !== undefined
                        ? fetched.indicadoresOrdenPorEstudiante
                        : isRemoteEmpty
                          ? {}
                          : prev.indicadoresOrdenPorEstudiante ?? {},
                    instrumentosEvaluacion:
                      fetched.instrumentosEvaluacion !== undefined
                        ? fetched.instrumentosEvaluacion
                        : prev.instrumentosEvaluacion ?? [],
                    controlPeriodosLapsos:
                      fetched.controlPeriodosLapsos ?? prev.controlPeriodosLapsos,
                    historialPeriodos:
                      fetched.historialPeriodos !== undefined
                        ? fetched.historialPeriodos
                        : prev.historialPeriodos ?? [],
                  },
                  starterTemplates[0]
                )
              );
              schoolStateRef.current = next;
              return next;
            });
          }
        }

        resetSessionWorkspace({
          role: 'teacher',
          displayName: found.nombre,
          usuario: found.usuario,
          grado: found.grado,
          grados: getMaestraGrados(found),
          maestraId: found.id,
        });
        return { ok: true };
      }

      // Buscar profesores de extraacadémica (Robótica, Inglés, Música)
      const matchExtra = (
        list: ProfesorExtraacademica[]
      ): ProfesorExtraacademica | undefined =>
        list.find((p) => {
          const pRaw = p.usuario.trim().toLowerCase();
          const pNorm = normalizeTeacherUsername(p.usuario);
          return pRaw === clean || (Boolean(normInput) && pNorm === normInput);
        });

      let extraCandidates = schoolStateRef.current.profesoresExtraacademica ?? [];
      let foundExtra = matchExtra(extraCandidates);

      if (supabaseReady && (!foundExtra || !foundExtra.activa)) {
        const remoteExtraRes =
          await fetchProfesoresExtraacademicaFromSupabase(supabaseConfig);
        if (
          remoteExtraRes.ok &&
          remoteExtraRes.profesores &&
          remoteExtraRes.profesores.length > 0
        ) {
          const normalizedExtra = normalizeExistingProfesoresExtraSafe(
            remoteExtraRes.profesores,
            candidateList,
            configuredAdminUser,
            schoolStateRef.current.supervisores ?? [],
            adminCandidates
          );
          extraCandidates = normalizedExtra;
          foundExtra = matchExtra(extraCandidates);
          setSchoolState((prev) => ({
            ...prev,
            profesoresExtraacademica: normalizedExtra,
          }));
        }
      }

      let supCandidates = schoolStateRef.current.supervisores ?? [];
      const matchSupervisor = (list: Supervisor[]): Supervisor | undefined =>
        list.find((s) => {
          const sRaw = s.usuario.trim().toLowerCase();
          const sNorm = normalizeTeacherUsername(s.usuario);
          return sRaw === clean || (Boolean(normInput) && sNorm === normInput);
        });

      if (!foundExtra) {
        let foundSupervisor = matchSupervisor(supCandidates);

        if (supabaseReady && (!foundSupervisor || !foundSupervisor.activa)) {
          const remoteSupRes = await fetchSupervisoresFromSupabase(supabaseConfig);
          if (
            remoteSupRes.ok &&
            remoteSupRes.supervisores &&
            remoteSupRes.supervisores.length > 0
          ) {
            const normalizedSups = normalizeExistingSupervisoresSafe(
              remoteSupRes.supervisores,
              candidateList,
              extraCandidates,
              configuredAdminUser,
              adminCandidates
            );
            supCandidates = normalizedSups;
            foundSupervisor = matchSupervisor(supCandidates);
            setSchoolState((prev) => ({
              ...prev,
              supervisores: normalizedSups,
            }));
          }
        }

        if (foundSupervisor) {
          if (!foundSupervisor.activa) {
            return {
              ok: false,
              error: 'Credencial errónea. Verifica e intenta nuevamente.',
            };
          }

          if (supabaseReady) {
            const res = await fetchSchoolStateFromSupabase(
              supabaseConfig,
              starterTemplates[0]
            );
            if (res.ok && res.state) {
              const fetched = res.state;
              setSchoolState((prev) => {
                const isRemoteEmpty =
                  fetched.estudiantes.length === 0 &&
                  fetched.boletas.length === 0 &&
                  fetched.maestras.length === 0;
                const next = reconcileBoletasWithIndicadoresBanco(
                  migrateLegacySchoolState(
                    {
                      ...fetched,
                      indicadoresBanco:
                        fetched.indicadoresBanco !== undefined
                          ? fetched.indicadoresBanco
                          : fetched.boletas.length === 0
                            ? {}
                            : undefined,
                      administradores:
                        fetched.administradores !== undefined
                          ? fetched.administradores
                          : isRemoteEmpty
                            ? []
                            : prev.administradores ?? [],
                      profesoresExtraacademica:
                        fetched.profesoresExtraacademica !== undefined
                          ? fetched.profesoresExtraacademica
                          : isRemoteEmpty
                            ? []
                            : prev.profesoresExtraacademica ?? [],
                      supervisores:
                        fetched.supervisores !== undefined
                          ? fetched.supervisores
                          : isRemoteEmpty
                            ? []
                            : prev.supervisores ?? [],
                      extraacademicaIndicadoresBanco:
                        fetched.extraacademicaIndicadoresBanco !== undefined
                          ? fetched.extraacademicaIndicadoresBanco
                          : fetched.estudiantes.length === 0 &&
                              fetched.boletas.length === 0
                            ? {}
                            : prev.extraacademicaIndicadoresBanco ?? {},
                      extraacademicaEvaluaciones:
                        fetched.extraacademicaEvaluaciones !== undefined
                          ? fetched.extraacademicaEvaluaciones
                          : fetched.estudiantes.length === 0 &&
                              fetched.boletas.length === 0
                            ? {}
                            : prev.extraacademicaEvaluaciones ?? {},
                      indicadoresOrdenPorGrado:
                        fetched.indicadoresOrdenPorGrado !== undefined
                          ? fetched.indicadoresOrdenPorGrado
                          : isRemoteEmpty
                            ? {}
                            : prev.indicadoresOrdenPorGrado ?? {},
                      indicadoresOrdenPorEstudiante:
                        fetched.indicadoresOrdenPorEstudiante !== undefined
                          ? fetched.indicadoresOrdenPorEstudiante
                          : isRemoteEmpty
                            ? {}
                            : prev.indicadoresOrdenPorEstudiante ?? {},
                      instrumentosEvaluacion:
                        fetched.instrumentosEvaluacion !== undefined
                          ? fetched.instrumentosEvaluacion
                          : prev.instrumentosEvaluacion ?? [],
                      controlPeriodosLapsos:
                        fetched.controlPeriodosLapsos ?? prev.controlPeriodosLapsos,
                      historialPeriodos:
                        fetched.historialPeriodos !== undefined
                          ? fetched.historialPeriodos
                          : prev.historialPeriodos ?? [],
                    },
                    starterTemplates[0]
                  )
                );
                schoolStateRef.current = next;
                return next;
              });
            }
          }

          resetSessionWorkspace({
            role: 'supervisor',
            displayName: foundSupervisor.nombre,
            usuario: foundSupervisor.usuario,
            grado: null,
            supervisorId: foundSupervisor.id,
          });
          return { ok: true };
        }

        return {
          ok: false,
          error: 'Credencial errónea. Verifica e intenta nuevamente.',
        };
      }

      if (!foundExtra.activa) {
        return {
          ok: false,
          error: 'Credencial errónea. Verifica e intenta nuevamente.',
        };
      }

      if (supabaseReady) {
        const res = await fetchSchoolStateFromSupabase(
          supabaseConfig,
          starterTemplates[0]
        );
        if (res.ok && res.state) {
          const fetched = res.state;
          setSchoolState((prev) => {
            const isRemoteEmpty =
              fetched.estudiantes.length === 0 &&
              fetched.boletas.length === 0 &&
              fetched.maestras.length === 0;
            const next = reconcileBoletasWithIndicadoresBanco(
              migrateLegacySchoolState(
                {
                  ...fetched,
                  indicadoresBanco:
                    fetched.indicadoresBanco !== undefined
                      ? fetched.indicadoresBanco
                      : fetched.boletas.length === 0
                        ? {}
                        : undefined,
                  administradores:
                    fetched.administradores !== undefined
                      ? fetched.administradores
                      : isRemoteEmpty
                        ? []
                        : prev.administradores ?? [],
                  profesoresExtraacademica:
                    fetched.profesoresExtraacademica !== undefined
                      ? fetched.profesoresExtraacademica
                      : isRemoteEmpty
                        ? []
                        : prev.profesoresExtraacademica ?? [],
                  supervisores:
                    fetched.supervisores !== undefined
                      ? fetched.supervisores
                      : isRemoteEmpty
                        ? []
                        : prev.supervisores ?? [],
                  extraacademicaIndicadoresBanco:
                    fetched.extraacademicaIndicadoresBanco !== undefined
                      ? fetched.extraacademicaIndicadoresBanco
                      : fetched.estudiantes.length === 0 &&
                          fetched.boletas.length === 0
                        ? {}
                        : prev.extraacademicaIndicadoresBanco ?? {},
                  extraacademicaEvaluaciones:
                    fetched.extraacademicaEvaluaciones !== undefined
                      ? fetched.extraacademicaEvaluaciones
                      : fetched.estudiantes.length === 0 &&
                          fetched.boletas.length === 0
                        ? {}
                        : prev.extraacademicaEvaluaciones ?? {},
                  indicadoresOrdenPorGrado:
                    fetched.indicadoresOrdenPorGrado !== undefined
                      ? fetched.indicadoresOrdenPorGrado
                      : isRemoteEmpty
                        ? {}
                        : prev.indicadoresOrdenPorGrado ?? {},
                  indicadoresOrdenPorEstudiante:
                    fetched.indicadoresOrdenPorEstudiante !== undefined
                      ? fetched.indicadoresOrdenPorEstudiante
                      : isRemoteEmpty
                        ? {}
                        : prev.indicadoresOrdenPorEstudiante ?? {},
                  instrumentosEvaluacion:
                    fetched.instrumentosEvaluacion !== undefined
                      ? fetched.instrumentosEvaluacion
                      : prev.instrumentosEvaluacion ?? [],
                  controlPeriodosLapsos:
                    fetched.controlPeriodosLapsos ?? prev.controlPeriodosLapsos,
                  historialPeriodos:
                    fetched.historialPeriodos !== undefined
                      ? fetched.historialPeriodos
                      : prev.historialPeriodos ?? [],
                },
                starterTemplates[0]
              )
            );
            schoolStateRef.current = next;
            return next;
          });
        }
      }

      resetSessionWorkspace({
        role: 'extraacademica',
        displayName: foundExtra.nombre,
        usuario: foundExtra.usuario,
        grado: null,
        materiaExtraacademica: foundExtra.materia,
        extraTeacherId: foundExtra.id,
      });
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'No se pudo verificar la credencial. Intenta nuevamente.',
      };
    }
  };

  // Pantalla de inicio de sesión
  if (!session) {
    return <AuthGate onVerifyAndLogin={handleVerifyAndLogin} />;
  }

  const visibleStudentsCount =
    hasAdminAccess(session) ||
    session.role === 'supervisor' ||
    session.role === 'extraacademica'
      ? schoolState.estudiantes.length
      : schoolState.estudiantes.filter((e) =>
          hasSessionGradeAccess(session, e.grado)
        ).length;

  const handleOpenBoletaHeaderPanel = () => {
    if (session.role === 'extraacademica') return;
    if (showBoletaHeaderEditor) {
      runWithUnsavedGuard('Estudiantes y Boletas', () =>
        navigate(APP_ROUTES.boletas)
      );
    } else {
      runWithUnsavedGuard('Encabezado y proyecto', () =>
        navigate(APP_ROUTES.boletasEncabezado)
      );
    }
  };

  const handleOpenTeacherProfilePanel = () => {
    if (session.role !== 'teacher') return;
    if (showTeacherProfileEditor) {
      runWithUnsavedGuard('Estudiantes y Boletas', () =>
        navigate(APP_ROUTES.boletas)
      );
    } else {
      runWithUnsavedGuard('Mis datos de maestra', () =>
        navigate(APP_ROUTES.boletasMiPerfil)
      );
    }
  };

  const handleTransferStudents = async (
    config: TransferStudentsConfig
  ): Promise<void> => {
    if (!session || (!hasAdminAccess(session) && session.role !== 'supervisor')) {
      return;
    }
    const prev = schoolStateRef.current;
    if (isStateReadOnlyForSession(prev)) return;

    const idSet = new Set(config.studentIds);
    if (idSet.size === 0) return;

    const now = new Date().toISOString();
    const currentBankMap = buildGradeIndicatorsMap(prev);
    const nextBanco: Partial<Record<GradoEscolar, IndicadorBase[]>> = {
      ...currentBankMap,
    };
    let nextExtraBanco: ExtraacademicaIndicadoresBanco | undefined =
      prev.extraacademicaIndicadoresBanco
        ? { ...prev.extraacademicaIndicadoresBanco }
        : undefined;
    let extraBancoTouched = false;
    const nextExtraEvals: ExtraacademicaEvaluacionesMap = {
      ...(prev.extraacademicaEvaluaciones ?? {}),
    };
    let extraEvalsTouched = false;
    const nextStudentOrder = { ...(prev.indicadoresOrdenPorEstudiante ?? {}) };
    let studentOrderTouched = false;

    const touchedGrados = new Set<GradoEscolar>([config.targetGrado]);
    const estAudit = { ...(prev.auditoriaActualizaciones?.estudiantes ?? {}) };
    const bolAudit = { ...(prev.auditoriaActualizaciones?.boletas ?? {}) };
    const estActor = buildAuditActor(
      `Transferido a ${config.targetGrado}${
        config.conIndicadores ? ' (con indicadores)' : ' (sin indicadores)'
      }`
    );

    const activeTeacherForTarget = prev.maestras.find(
      (m) => m.activa && getMaestraGrados(m).includes(config.targetGrado)
    );
    const existingTargetBoleta = prev.boletas.find(
      (b) => b.grado === config.targetGrado
    );

    const nextEstudiantes = prev.estudiantes
      .map((est) => {
        if (!idSet.has(est.id)) return est;
        touchedGrados.add(est.grado);
        if (estActor) estAudit[est.id] = estActor;
        return {
          ...est,
          grado: config.targetGrado,
          seccion: config.targetSeccion ?? est.seccion ?? 'A',
        };
      })
      .sort(compareEstudiantesByGradoAndName);

    const updatedStudentIds = new Set<string>();
    prev.estudiantes.forEach((est) => {
      if (!idSet.has(est.id)) return;
      updatedStudentIds.add(est.id);
      const sourceGrado = est.grado;
      const targetGrado = config.targetGrado;

      if (sourceGrado !== targetGrado) {
        // Limpiar studentId de indicadores específicos del grado anterior
        const sourceList = nextBanco[sourceGrado] ?? [];
        nextBanco[sourceGrado] = sourceList.map((ind) =>
          Array.isArray(ind.estudianteIds) && ind.estudianteIds.includes(est.id)
            ? {
                ...ind,
                estudianteIds: ind.estudianteIds.filter((id) => id !== est.id),
              }
            : ind
        );

        if (nextExtraBanco) {
          for (const [mKey, gMap] of Object.entries(nextExtraBanco)) {
            if (!gMap) continue;
            const sList = gMap[sourceGrado];
            if (!Array.isArray(sList)) continue;
            const hadId = sList.some(
              (ind) =>
                Array.isArray(ind.estudianteIds) &&
                ind.estudianteIds.includes(est.id)
            );
            if (hadId) {
              extraBancoTouched = true;
              nextExtraBanco[mKey as MateriaExtraacademica] = {
                ...gMap,
                [sourceGrado]: sList.map((ind) =>
                  Array.isArray(ind.estudianteIds) &&
                  ind.estudianteIds.includes(est.id)
                    ? {
                        ...ind,
                        estudianteIds: ind.estudianteIds.filter(
                          (id) => id !== est.id
                        ),
                      }
                    : ind
                ),
              };
            }
          }
        }
      }

      if (config.conIndicadores && sourceGrado !== targetGrado) {
        // Asegurar en el banco destino los indicadores propios del estudiante transferido para sobrevivir futuras reconciliaciones
        const sourceBoleta = prev.boletas.find((b) => b.estudianteId === est.id);
        const targetBank = [...(nextBanco[targetGrado] ?? [])];
        if (sourceBoleta) {
          sourceBoleta.indicadores.forEach((ind) => {
            const existsInTarget = targetBank.some((b) => b.id === ind.id);
            if (existsInTarget) {
              const idx = targetBank.findIndex((b) => b.id === ind.id);
              const existing = targetBank[idx];
              if (
                Array.isArray(existing.estudianteIds) &&
                !existing.estudianteIds.includes(est.id)
              ) {
                targetBank[idx] = {
                  ...existing,
                  estudianteIds: [...existing.estudianteIds, est.id],
                };
              }
            } else {
              targetBank.push({
                id: ind.id,
                area: ind.area,
                descripcion: ind.descripcion,
                vineta: normalizeIndicadorVineta(ind.vineta),
                estudianteIds: [est.id],
              });
            }
          });
          nextBanco[targetGrado] = targetBank;
        }
      }

      if (!config.conIndicadores && sourceGrado !== targetGrado) {
        if (nextExtraEvals[est.id]) {
          delete nextExtraEvals[est.id];
          extraEvalsTouched = true;
        }
        if (nextStudentOrder[est.id]) {
          delete nextStudentOrder[est.id];
          studentOrderTouched = true;
        }
      }
    });

    const nextBoletas = prev.boletas.map((b) => {
      if (!updatedStudentIds.has(b.estudianteId)) return b;
      const targetBank = nextBanco[config.targetGrado] ?? [];
      if (estActor) bolAudit[b.estudianteId] = estActor;

      const resolvedDocente =
        activeTeacherForTarget?.nombre ??
        existingTargetBoleta?.docenteNombre ??
        b.docenteNombre;
      const resolvedTitulo = existingTargetBoleta?.titulo ?? b.titulo;
      const resolvedProyecto =
        existingTargetBoleta?.proyectoAprendizaje ?? b.proyectoAprendizaje;
      const resolvedFecha = existingTargetBoleta?.fechaEntrega ?? b.fechaEntrega;

      if (config.conIndicadores) {
        // Conserva sus indicadores evaluados + suma indicadores generales del nuevo grado que aún no tenga
        const existingMap = new Map(b.indicadores.map((i) => [i.id, i]));
        const mergedIndicadores = [...b.indicadores];
        targetBank.forEach((base) => {
          if (!doesIndicatorApplyToStudent(base, b.estudianteId)) return;
          if (!existingMap.has(base.id)) {
            mergedIndicadores.push({
              id: base.id,
              area: base.area,
              descripcion: base.descripcion,
              nivel: '',
              vineta: normalizeIndicadorVineta(base.vineta),
            });
          }
        });
        return {
          ...b,
          grado: config.targetGrado,
          docenteNombre: resolvedDocente,
          titulo: resolvedTitulo,
          proyectoAprendizaje: resolvedProyecto,
          fechaEntrega: resolvedFecha,
          indicadores: mergedIndicadores,
          updatedAt: now,
        };
      }

      // Sin indicadores: reconstruir limpio desde el banco del nuevo grado
      const cleanIndicadores: IndicadorEvaluado[] = targetBank
        .filter((base) => doesIndicatorApplyToStudent(base, b.estudianteId))
        .map((base) => ({
          id: base.id,
          area: base.area,
          descripcion: base.descripcion,
          nivel: '',
          vineta: normalizeIndicadorVineta(base.vineta),
        }));

      return {
        ...b,
        grado: config.targetGrado,
        docenteNombre: resolvedDocente,
        titulo: resolvedTitulo,
        proyectoAprendizaje: resolvedProyecto,
        fechaEntrega: resolvedFecha,
        indicadores: cleanIndicadores,
        updatedAt: now,
      };
    });

    const nextState = syncActiveLapsoSnapshotState({
      ...prev,
      estudiantes: nextEstudiantes,
      boletas: nextBoletas,
      indicadoresBanco: nextBanco,
      ...(extraBancoTouched && nextExtraBanco
        ? { extraacademicaIndicadoresBanco: nextExtraBanco }
        : {}),
      ...(extraEvalsTouched
        ? { extraacademicaEvaluaciones: nextExtraEvals }
        : {}),
      ...(studentOrderTouched
        ? { indicadoresOrdenPorEstudiante: nextStudentOrder }
        : {}),
      auditoriaActualizaciones: {
        ...(prev.auditoriaActualizaciones ?? {}),
        estudiantes: estAudit,
        boletas: bolAudit,
      },
    });
    schoolStateRef.current = nextState;
    setSchoolState(nextState);

    await runTrackedSave(
      async (): Promise<{ ok: boolean; error?: string }> => {
        if (!supabaseReady) return { ok: true };
        const bankRes = await enqueueBankAndGradeBoletasSave(
          Array.from(touchedGrados)
        );
        if (!bankRes.ok) return bankRes;
        const touchedStudents = nextState.estudiantes.filter((e) =>
          updatedStudentIds.has(e.id)
        );
        if (touchedStudents.length > 0) {
          const sRes = await pushEstudiantesBatch(supabaseConfig, touchedStudents);
          if (!sRes.ok) {
            return {
              ok: false,
              error: sRes.error ?? 'Error al transferir estudiantes en Supabase.',
            };
          }
        }
        if (extraBancoTouched && nextExtraBanco) {
          await pushExtraacademicaIndicadoresToSupabase(
            supabaseConfig,
            nextExtraBanco
          );
        }
        if (extraEvalsTouched) {
          await pushExtraacademicaEvaluacionesToSupabase(
            supabaseConfig,
            nextExtraEvals
          );
        }
        if (studentOrderTouched) {
          await pushIndicadoresOrdenToSupabase(
            supabaseConfig,
            nextState.indicadoresOrdenPorGrado ?? {},
            nextStudentOrder
          );
        }
        await pushLatestControlLapsosIfReady();
        return { ok: true };
      },
      (res) => res.ok,
      {
        savingMsg: 'Transfiriendo estudiantes...',
        successMsg: 'Transferencia guardada correctamente',
        getError: (res) => res.error,
      }
    );
  };

  const handleSaveIndicatorSupervisorReview = async (params: {
    scope: 'grade' | 'extra';
    grado: GradoEscolar;
    indicatorId: string;
    materia?: MateriaExtraacademica;
    revision: RevisionSupervisorIndicador;
  }): Promise<void> => {
    if (!session || (session.role !== 'supervisor' && !hasAdminAccess(session))) {
      return;
    }
    const prev = schoolStateRef.current;
    if (isStateReadOnlyForSession(prev)) return;

    const now = new Date().toISOString();
    const stampedRevision: RevisionSupervisorIndicador = {
      ...params.revision,
      revisadoAt: params.revision.revisadoAt ?? now,
      revisadoPorNombre: session.displayName,
      revisadoPorUsuario: session.usuario,
      revisadoPorRole: session.role,
    };

    const actor = buildAuditActor(
      stampedRevision.recomendacion
        ? 'Recomendación de supervisión'
        : 'Revisión de indicador actualizada'
    );

    if (params.scope === 'grade') {
      const currentBankMap = buildGradeIndicatorsMap(prev);
      const list = currentBankMap[params.grado] ?? [];
      const nextList = list.map((it) =>
        it.id === params.indicatorId
          ? { ...it, revisionSupervisor: stampedRevision }
          : it
      );
      const nextBanco: Partial<Record<GradoEscolar, IndicadorBase[]>> = {
        ...currentBankMap,
        [params.grado]: nextList,
      };
      const nextIndAudit = {
        ...(prev.auditoriaActualizaciones?.indicadoresBanco ?? {}),
      };
      if (actor) nextIndAudit[params.indicatorId] = actor;

      const nextState = syncActiveLapsoSnapshotState({
        ...prev,
        indicadoresBanco: nextBanco,
        auditoriaActualizaciones: {
          ...(prev.auditoriaActualizaciones ?? {}),
          indicadoresBanco: nextIndAudit,
        },
      });
      schoolStateRef.current = nextState;
      setSchoolState(nextState);

      void runTrackedSave(
        async () => {
          if (!supabaseReady) return { ok: true };
          const res = await pushIndicadoresBancoToSupabase(supabaseConfig, {
            ...buildGradeIndicatorsMap(nextState),
            ...nextBanco,
          });
          if (!res.ok) {
            return {
              ok: false,
              error: res.error ?? 'Error al guardar revisión en Supabase.',
            };
          }
          await pushLatestAuditoriaIfReady();
          await pushLatestControlLapsosIfReady();
          return { ok: true };
        },
        (res) => res.ok,
        {
          savingMsg: 'Guardando revisión...',
          successMsg: 'Revisión guardada correctamente',
          getError: (res) => res.error,
        }
      );
      return;
    }

    if (params.scope === 'extra' && params.materia) {
      const prevAll = prev.extraacademicaIndicadoresBanco ?? {};
      const prevMat = prevAll[params.materia] ?? {};
      const prevList = prevMat[params.grado] ?? [];
      const nextList = prevList.map((it) =>
        it.id === params.indicatorId
          ? { ...it, revisionSupervisor: stampedRevision }
          : it
      );
      const nextExtraBanco: ExtraacademicaIndicadoresBanco = {
        ...prevAll,
        [params.materia]: {
          ...prevMat,
          [params.grado]: nextList,
        },
      };
      const nextIndAudit = {
        ...(prev.auditoriaActualizaciones?.indicadoresBanco ?? {}),
      };
      if (actor) nextIndAudit[params.indicatorId] = actor;

      const nextState = syncActiveLapsoSnapshotState({
        ...prev,
        extraacademicaIndicadoresBanco: nextExtraBanco,
        auditoriaActualizaciones: {
          ...(prev.auditoriaActualizaciones ?? {}),
          indicadoresBanco: nextIndAudit,
        },
      });
      schoolStateRef.current = nextState;
      setSchoolState(nextState);

      void runTrackedSave(
        async () => {
          if (!supabaseReady) return { ok: true };
          const res = await pushExtraacademicaIndicadoresToSupabase(
            supabaseConfig,
            nextExtraBanco
          );
          if (!res.ok) {
            return {
              ok: false,
              error: res.error ?? 'Error al guardar revisión en Supabase.',
            };
          }
          await pushLatestAuditoriaIfReady();
          await pushLatestControlLapsosIfReady();
          return { ok: true };
        },
        (res) => res.ok,
        {
          savingMsg: 'Guardando revisión...',
          successMsg: 'Revisión guardada correctamente',
          getError: (res) => res.error,
        }
      );
    }
  };

  const handleUseCorrectionAsIndicator = async (params: {
    scope: 'grade' | 'extra';
    grado: GradoEscolar;
    indicatorId: string;
    materia?: MateriaExtraacademica;
    correctedText: string;
  }): Promise<void> => {
    if (!session) return;
    const cleanText = params.correctedText.trim();
    if (!cleanText) return;

    const prev = schoolStateRef.current;
    if (isStateReadOnlyForSession(prev)) return;

    if (
      params.scope === 'grade' &&
      session.role === 'teacher' &&
      !hasSessionGradeAccess(session, params.grado)
    ) {
      return;
    }
    if (
      params.scope === 'extra' &&
      session.role === 'extraacademica' &&
      session.materiaExtraacademica !== params.materia
    ) {
      return;
    }

    const now = new Date().toISOString();
    const actor = buildAuditActor('Corrección aplicada como indicador');

    if (params.scope === 'grade') {
      const currentBankMap = buildGradeIndicatorsMap(prev);
      const list = currentBankMap[params.grado] ?? [];
      const nextList = list.map((it) => {
        if (it.id !== params.indicatorId) return it;
        return {
          ...it,
          descripcion: cleanText,
          revisionSupervisor: {
            estado: 'pendiente',
            corregidoAt: now,
            corregidoPorNombre: session.displayName,
          },
          ...(actor ? { actualizadoPor: actor } : {}),
        };
      });
      const nextBanco: Partial<Record<GradoEscolar, IndicadorBase[]>> = {
        ...currentBankMap,
        [params.grado]: nextList,
      };
      const nextBoletas = prev.boletas.map((b) => {
        if (b.grado !== params.grado) return b;
        const hadInd = b.indicadores.some((i) => i.id === params.indicatorId);
        if (!hadInd) return b;
        return {
          ...b,
          indicadores: b.indicadores.map((i) =>
            i.id === params.indicatorId ? { ...i, descripcion: cleanText } : i
          ),
          updatedAt: now,
        };
      });

      const nextIndAudit = {
        ...(prev.auditoriaActualizaciones?.indicadoresBanco ?? {}),
      };
      if (actor) nextIndAudit[params.indicatorId] = actor;

      const nextState = syncActiveLapsoSnapshotState({
        ...prev,
        indicadoresBanco: nextBanco,
        boletas: nextBoletas,
        auditoriaActualizaciones: {
          ...(prev.auditoriaActualizaciones ?? {}),
          indicadoresBanco: nextIndAudit,
        },
      });
      schoolStateRef.current = nextState;
      setSchoolState(nextState);

      void runTrackedSave(
        async () => {
          if (!supabaseReady) return { ok: true };
          return enqueueBankAndGradeBoletasSave([params.grado]);
        },
        (res) => res.ok,
        {
          savingMsg: 'Aplicando corrección...',
          successMsg: 'Corrección aplicada al indicador',
          getError: (res) => res.error,
        }
      );
      return;
    }

    if (params.scope === 'extra' && params.materia) {
      const prevAll = prev.extraacademicaIndicadoresBanco ?? {};
      const prevMat = prevAll[params.materia] ?? {};
      const prevList = prevMat[params.grado] ?? [];
      const nextList = prevList.map((it) => {
        if (it.id !== params.indicatorId) return it;
        return {
          ...it,
          descripcion: cleanText,
          revisionSupervisor: {
            estado: 'pendiente',
            corregidoAt: now,
            corregidoPorNombre: session.displayName,
          },
          ...(actor ? { actualizadoPor: actor } : {}),
        };
      });
      const nextExtraBanco: ExtraacademicaIndicadoresBanco = {
        ...prevAll,
        [params.materia]: {
          ...prevMat,
          [params.grado]: nextList,
        },
      };
      const nextIndAudit = {
        ...(prev.auditoriaActualizaciones?.indicadoresBanco ?? {}),
      };
      if (actor) nextIndAudit[params.indicatorId] = actor;

      const nextState = syncActiveLapsoSnapshotState({
        ...prev,
        extraacademicaIndicadoresBanco: nextExtraBanco,
        auditoriaActualizaciones: {
          ...(prev.auditoriaActualizaciones ?? {}),
          indicadoresBanco: nextIndAudit,
        },
      });
      schoolStateRef.current = nextState;
      setSchoolState(nextState);

      void runTrackedSave(
        async () => {
          if (!supabaseReady) return { ok: true };
          const res = await pushExtraacademicaIndicadoresToSupabase(
            supabaseConfig,
            nextExtraBanco
          );
          if (!res.ok) {
            return {
              ok: false,
              error: res.error ?? 'Error al aplicar corrección en Supabase.',
            };
          }
          await pushLatestAuditoriaIfReady();
          await pushLatestControlLapsosIfReady();
          return { ok: true };
        },
        (res) => res.ok,
        {
          savingMsg: 'Aplicando corrección...',
          successMsg: 'Corrección aplicada al indicador',
          getError: (res) => res.error,
        }
      );
    }
  };

  const handleAcceptIndicatorRecommendation = async (params: {
    scope: 'grade' | 'extra';
    grado: GradoEscolar;
    indicatorId: string;
    materia?: MateriaExtraacademica;
  }): Promise<void> => {
    if (!session) return;
    const prev = schoolStateRef.current;
    if (isStateReadOnlyForSession(prev)) return;

    if (
      params.scope === 'grade' &&
      session.role === 'teacher' &&
      !hasSessionGradeAccess(session, params.grado)
    ) {
      return;
    }
    if (
      params.scope === 'extra' &&
      session.role === 'extraacademica' &&
      session.materiaExtraacademica !== params.materia
    ) {
      return;
    }

    const now = new Date().toISOString();
    const actor = buildAuditActor('Recomendación aceptada por docente');

    if (params.scope === 'grade') {
      const currentBankMap = buildGradeIndicatorsMap(prev);
      const list = currentBankMap[params.grado] ?? [];
      const nextList = list.map((it) => {
        if (it.id !== params.indicatorId) return it;
        return {
          ...it,
          revisionSupervisor: {
            estado: 'aprobado' as const,
            corregidoAt: now,
            corregidoPorDocenteNombre: session.displayName,
          },
          ...(actor ? { actualizadoPor: actor } : {}),
        };
      });
      const nextBanco: Partial<Record<GradoEscolar, IndicadorBase[]>> = {
        ...currentBankMap,
        [params.grado]: nextList,
      };
      const nextIndAudit = {
        ...(prev.auditoriaActualizaciones?.indicadoresBanco ?? {}),
      };
      if (actor) nextIndAudit[params.indicatorId] = actor;

      const nextState = syncActiveLapsoSnapshotState({
        ...prev,
        indicadoresBanco: nextBanco,
        auditoriaActualizaciones: {
          ...(prev.auditoriaActualizaciones ?? {}),
          indicadoresBanco: nextIndAudit,
        },
      });
      schoolStateRef.current = nextState;
      setSchoolState(nextState);

      await runTrackedSave(
        async () => {
          if (!supabaseReady) return { ok: true };
          const res = await pushIndicadoresBancoToSupabase(supabaseConfig, {
            ...buildGradeIndicatorsMap(nextState),
            ...nextBanco,
          });
          if (!res.ok) {
            return {
              ok: false,
              error: res.error ?? 'Error al aceptar recomendación en Supabase.',
            };
          }
          await pushLatestAuditoriaIfReady();
          await pushLatestControlLapsosIfReady();
          return { ok: true };
        },
        (res) => res.ok,
        {
          savingMsg: 'Aceptando recomendación...',
          successMsg: 'Recomendación aceptada',
          getError: (res) => res.error,
        }
      );
      return;
    }

    if (params.scope === 'extra' && params.materia) {
      const prevAll = prev.extraacademicaIndicadoresBanco ?? {};
      const prevMat = prevAll[params.materia] ?? {};
      const prevList = prevMat[params.grado] ?? [];
      const nextList = prevList.map((it) => {
        if (it.id !== params.indicatorId) return it;
        return {
          ...it,
          revisionSupervisor: {
            estado: 'aprobado' as const,
            corregidoAt: now,
            corregidoPorDocenteNombre: session.displayName,
          },
          ...(actor ? { actualizadoPor: actor } : {}),
        };
      });
      const nextExtraBanco: ExtraacademicaIndicadoresBanco = {
        ...prevAll,
        [params.materia]: {
          ...prevMat,
          [params.grado]: nextList,
        },
      };
      const nextIndAudit = {
        ...(prev.auditoriaActualizaciones?.indicadoresBanco ?? {}),
      };
      if (actor) nextIndAudit[params.indicatorId] = actor;

      const nextState = syncActiveLapsoSnapshotState({
        ...prev,
        extraacademicaIndicadoresBanco: nextExtraBanco,
        auditoriaActualizaciones: {
          ...(prev.auditoriaActualizaciones ?? {}),
          indicadoresBanco: nextIndAudit,
        },
      });
      schoolStateRef.current = nextState;
      setSchoolState(nextState);

      await runTrackedSave(
        async () => {
          if (!supabaseReady) return { ok: true };
          const res = await pushExtraacademicaIndicadoresToSupabase(
            supabaseConfig,
            nextExtraBanco
          );
          if (!res.ok) {
            return {
              ok: false,
              error: res.error ?? 'Error al aceptar recomendación en Supabase.',
            };
          }
          await pushLatestAuditoriaIfReady();
          await pushLatestControlLapsosIfReady();
          return { ok: true };
        },
        (res) => res.ok,
        {
          savingMsg: 'Aceptando recomendación...',
          successMsg: 'Recomendación aceptada',
          getError: (res) => res.error,
        }
      );
    }
  };

  const applyTargetLapsoActivation = (
    prevWithSnapshot: SchoolDatabaseState,
    targetLapso: NumeroLapso,
    now: string
  ): SchoolDatabaseState => {
    const control = resolveControlPeriodosLapsos(prevWithSnapshot);
    if (control.lapsoActivo === targetLapso) {
      return prevWithSnapshot;
    }

    const existingTargetSnap = control.lapsosData[targetLapso];
    const isTargetClosed = Boolean(control.estadosLapsos[targetLapso]?.cerrado);

    let targetBoletas: BoletaInforme[];
    let targetBanco: Partial<Record<GradoEscolar, IndicadorBase[]>>;
    let targetOrdenGrado: Partial<Record<GradoEscolar, string[]>>;
    let targetOrdenEst: Record<string, string[]>;
    let targetExtraBanco: ExtraacademicaIndicadoresBanco;
    let targetExtraEvals: ExtraacademicaEvaluacionesMap;
    let targetInstrumentos: InstrumentoEvaluacion[];

    if (existingTargetSnap) {
      // Sincroniza nuevos estudiantes registrados y el nombre vigente de la maestra si el lapso está abierto
      const boletasByStudent = new Map(
        (existingTargetSnap.boletas ?? []).map((b) => [b.estudianteId, b])
      );
      targetBanco = existingTargetSnap.indicadoresBanco ?? {};
      targetBoletas = prevWithSnapshot.estudiantes.map((est) => {
        const activeTeacherName = resolveActiveTeacherNameForGrade(
          prevWithSnapshot.maestras,
          est.grado
        );
        const existing = boletasByStudent.get(est.id);
        if (existing) {
          if (
            !isTargetClosed &&
            activeTeacherName &&
            existing.docenteNombre !== activeTeacherName
          ) {
            return {
              ...existing,
              docenteNombre: activeTeacherName,
              updatedAt: now,
            };
          }
          return existing;
        }
        const gradeBank = targetBanco[est.grado] ?? [];
        return {
          id: `bol_${est.id}_L${targetLapso}`,
          estudianteId: est.id,
          grado: est.grado,
          titulo: 'INFORME PEDAGÓGICO – EDUCACIÓN PRIMARIA',
          docenteNombre: activeTeacherName,
          fechaEntrega: '',
          proyectoAprendizaje: '',
          indicadores: gradeBank
            .filter((base) => doesIndicatorApplyToStudent(base, est.id))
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
      });
      targetOrdenGrado = existingTargetSnap.indicadoresOrdenPorGrado ?? {};
      targetOrdenEst = existingTargetSnap.indicadoresOrdenPorEstudiante ?? {};
      targetExtraBanco = existingTargetSnap.extraacademicaIndicadoresBanco ?? {};
      targetExtraEvals = existingTargetSnap.extraacademicaEvaluaciones ?? {};
      targetInstrumentos = existingTargetSnap.instrumentosEvaluacion ?? [];
    } else {
      // Primera apertura de un nuevo lapso: copia estructura base con estimaciones limpias
      const baseBanco = buildGradeIndicatorsMap(prevWithSnapshot);
      targetBanco = JSON.parse(JSON.stringify(baseBanco));
      targetBoletas = prevWithSnapshot.estudiantes.map((est) => {
        const currentBol = prevWithSnapshot.boletas.find(
          (b) => b.estudianteId === est.id
        );
        const activeTeacherName = resolveActiveTeacherNameForGrade(
          prevWithSnapshot.maestras,
          est.grado
        );
        const gradeBank = targetBanco[est.grado] ?? [];
        return {
          id: `bol_${est.id}_L${targetLapso}`,
          estudianteId: est.id,
          grado: est.grado,
          titulo:
            currentBol?.titulo ?? 'INFORME PEDAGÓGICO – EDUCACIÓN PRIMARIA',
          docenteNombre: activeTeacherName || currentBol?.docenteNombre || '',
          fechaEntrega: '',
          proyectoAprendizaje: '',
          indicadores: gradeBank
            .filter((base) => doesIndicatorApplyToStudent(base, est.id))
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
      });
      targetOrdenGrado = JSON.parse(
        JSON.stringify(prevWithSnapshot.indicadoresOrdenPorGrado ?? {})
      );
      targetOrdenEst = {};
      targetExtraBanco = JSON.parse(
        JSON.stringify(prevWithSnapshot.extraacademicaIndicadoresBanco ?? {})
      );
      targetExtraEvals = {};
      targetInstrumentos = JSON.parse(
        JSON.stringify(prevWithSnapshot.instrumentosEvaluacion ?? [])
      );
    }

    const nextAnioEscolar = formatAnioEscolarWithLapso(
      targetLapso,
      control.periodoEscolarActual
    );

    const nextControl: ControlPeriodosLapsos = {
      ...control,
      lapsoActivo: targetLapso,
      lapsosData: {
        ...control.lapsosData,
        [targetLapso]: existingTargetSnap ?? {
          numero: targetLapso,
          boletas: targetBoletas,
          indicadoresBanco: targetBanco,
          indicadoresOrdenPorGrado: targetOrdenGrado,
          indicadoresOrdenPorEstudiante: targetOrdenEst,
          extraacademicaIndicadoresBanco: targetExtraBanco,
          extraacademicaEvaluaciones: targetExtraEvals,
          instrumentosEvaluacion: targetInstrumentos,
          updatedAt: now,
        },
      },
    };

    return {
      ...prevWithSnapshot,
      configuracionPlantel: {
        ...prevWithSnapshot.configuracionPlantel,
        anioEscolar: nextAnioEscolar,
        updatedAt: now,
      },
      boletas: targetBoletas,
      indicadoresBanco: targetBanco,
      indicadoresOrdenPorGrado: targetOrdenGrado,
      indicadoresOrdenPorEstudiante: targetOrdenEst,
      extraacademicaIndicadoresBanco: targetExtraBanco,
      extraacademicaEvaluaciones: targetExtraEvals,
      instrumentosEvaluacion: targetInstrumentos,
      controlPeriodosLapsos: nextControl,
    };
  };

  const handleSwitchActiveLapso = async (
    targetLapso: NumeroLapso
  ): Promise<void> => {
    if (!session || !hasAdminAccess(session)) return;
    const prevWithSnapshot = syncActiveLapsoSnapshotState(schoolStateRef.current);
    const control = resolveControlPeriodosLapsos(prevWithSnapshot);
    if (control.lapsoActivo === targetLapso) return;

    const lapsoLabel = getLapsoLabel(targetLapso);
    const now = new Date().toISOString();
    const nextState = applyTargetLapsoActivation(
      prevWithSnapshot,
      targetLapso,
      now
    );
    const nextControl = resolveControlPeriodosLapsos(nextState);

    schoolStateRef.current = nextState;
    setSchoolState(nextState);

    if (supabaseReady) {
      void runTrackedSave(
        async () => {
          const rCtrl = await pushControlPeriodosLapsosToSupabase(
            supabaseConfig,
            nextControl
          );
          if (!rCtrl.ok) return { ok: false, error: rCtrl.error };
          const syncRes = await syncAllStateToSupabase(supabaseConfig, nextState);
          if (!syncRes.ok) return { ok: false, error: syncRes.message };
          return { ok: true };
        },
        (res) => res.ok,
        {
          savingMsg: `Cambiando a ${lapsoLabel}...`,
          successMsg: `${lapsoLabel} activo`,
          getError: (res) => res.error,
        }
      );
    }
  };

  const handleRequestSwitchActiveLapso = (
    targetLapso: NumeroLapso
  ): Promise<boolean> => {
    if (!session || !hasAdminAccess(session)) return Promise.resolve(false);
    const currentControl = resolveControlPeriodosLapsos(schoolStateRef.current);
    if (currentControl.lapsoActivo === targetLapso) {
      return Promise.resolve(false);
    }
    return new Promise<boolean>((resolve) => {
      setPendingLapsoSwitch({
        targetLapso,
        resolve,
      });
    });
  };

  const handleCloseLapso = async (params: {
    lapso: NumeroLapso;
    createBackup?: boolean;
    backupNote?: string;
  }): Promise<{ ok: boolean; message?: string }> => {
    if (!session || (!hasAdminAccess(session) && session.role !== 'supervisor')) {
      return {
        ok: false,
        message: 'Solo Administrador o Supervisor pueden cerrar lapsos.',
      };
    }

    const prevWithSnapshot = syncActiveLapsoSnapshotState(schoolStateRef.current);
    const control = resolveControlPeriodosLapsos(prevWithSnapshot);
    const now = new Date().toISOString();

    const nextEstados: Record<NumeroLapso, EstadoLapsoInfo> = {
      ...control.estadosLapsos,
      [params.lapso]: {
        ...(control.estadosLapsos[params.lapso] ?? { numero: params.lapso }),
        numero: params.lapso,
        cerrado: true,
        cerradoPorNombre: session.displayName,
        cerradoPorUsuario: session.usuario,
        cerradoPorRole: session.role,
        cerradoAt: now,
      },
    };

    const nextControlAfterClose: ControlPeriodosLapsos = {
      ...control,
      estadosLapsos: nextEstados,
    };

    let nextHistorial = prevWithSnapshot.historialPeriodos ?? [];
    if (params.createBackup) {
      const backupEntry: HistorialPeriodoEscolar = {
        id: `hist_${control.periodoEscolarActual}_${Date.now()}`,
        periodoEscolar: control.periodoEscolarActual,
        creadoAt: now,
        creadoPorNombre: session.displayName,
        creadoPorUsuario: session.usuario,
        nota: params.backupNote?.trim() || `Cierre de ${getLapsoLabel(params.lapso)}`,
        configuracionPlantel: JSON.parse(
          JSON.stringify(prevWithSnapshot.configuracionPlantel)
        ),
        plantillaActiva: JSON.parse(JSON.stringify(prevWithSnapshot.plantillaActiva)),
        maestras: JSON.parse(JSON.stringify(prevWithSnapshot.maestras)),
        profesoresExtraacademica: JSON.parse(
          JSON.stringify(prevWithSnapshot.profesoresExtraacademica ?? [])
        ),
        supervisores: JSON.parse(
          JSON.stringify(prevWithSnapshot.supervisores ?? [])
        ),
        administradores: JSON.parse(
          JSON.stringify(prevWithSnapshot.administradores ?? [])
        ),
        estudiantes: JSON.parse(JSON.stringify(prevWithSnapshot.estudiantes)),
        estadosLapsos: nextEstados,
        lapsosData: JSON.parse(JSON.stringify(nextControlAfterClose.lapsosData)),
      };
      nextHistorial = [backupEntry, ...nextHistorial];
    }

    const stateAfterClose: SchoolDatabaseState = {
      ...prevWithSnapshot,
      controlPeriodosLapsos: nextControlAfterClose,
      historialPeriodos: nextHistorial,
    };

    // Avanza automáticamente al siguiente lapso abierto para que las maestras continúen trabajando sin cambiar manualmente
    const nextOpenAfter = ([1, 2, 3] as NumeroLapso[]).find(
      (n) => n > params.lapso && !nextEstados[n]?.cerrado
    );
    const anyRemainingOpen = ([1, 2, 3] as NumeroLapso[]).find(
      (n) => !nextEstados[n]?.cerrado
    );
    const autoNextLapso: NumeroLapso | null =
      nextOpenAfter ??
      (control.lapsoActivo === params.lapso ? anyRemainingOpen ?? null : null);

    const didAutoAdvance =
      autoNextLapso !== null && autoNextLapso !== control.lapsoActivo;

    const nextState = didAutoAdvance
      ? applyTargetLapsoActivation(stateAfterClose, autoNextLapso, now)
      : stateAfterClose;
    const finalControl = resolveControlPeriodosLapsos(nextState);

    schoolStateRef.current = nextState;
    setSchoolState(nextState);

    if (supabaseReady) {
      const saveRes = await runTrackedSave(
        async () => {
          const rCtrl = await pushControlPeriodosLapsosToSupabase(
            supabaseConfig,
            finalControl
          );
          if (!rCtrl.ok) return { ok: false, error: rCtrl.error };
          if (didAutoAdvance) {
            const syncRes = await syncAllStateToSupabase(supabaseConfig, nextState);
            if (!syncRes.ok) return { ok: false, error: syncRes.message };
          }
          if (params.createBackup) {
            const rHist = await pushHistorialPeriodosToSupabase(
              supabaseConfig,
              nextHistorial
            );
            if (!rHist.ok) return { ok: false, error: rHist.error };
          }
          return { ok: true };
        },
        (res) => res.ok,
        {
          savingMsg: `Cerrando ${getLapsoLabel(params.lapso)}...`,
          successMsg: didAutoAdvance
            ? `${getLapsoLabel(params.lapso)} cerrado · ${getLapsoLabel(autoNextLapso)} activo`
            : `${getLapsoLabel(params.lapso)} cerrado`,
          getError: (res) => res.error,
        }
      );
      if (!saveRes.ok) {
        return {
          ok: false,
          message: saveRes.error ?? 'No se pudo guardar el cierre del lapso.',
        };
      }
    }

    return {
      ok: true,
      message: `${getLapsoLabel(params.lapso)} cerrado en modo solo lectura.${
        didAutoAdvance
          ? ` El plantel pasó automáticamente a trabajar en el ${getLapsoLabel(autoNextLapso)}.`
          : ''
      }${params.createBackup ? ' Copia de seguridad archivada en Historial.' : ''}`,
    };
  };

  const handleReopenLapso = async (
    lapso: NumeroLapso
  ): Promise<{ ok: boolean; message?: string }> => {
    if (!session || !hasAdminAccess(session)) {
      return {
        ok: false,
        message: 'Solo Superadministrador o Administrador pueden reabrir un lapso cerrado.',
      };
    }

    const prevWithSnapshot = syncActiveLapsoSnapshotState(schoolStateRef.current);
    const control = resolveControlPeriodosLapsos(prevWithSnapshot);
    const now = new Date().toISOString();

    const nextControl: ControlPeriodosLapsos = {
      ...control,
      estadosLapsos: {
        ...control.estadosLapsos,
        [lapso]: {
          ...(control.estadosLapsos[lapso] ?? { numero: lapso }),
          numero: lapso,
          cerrado: false,
          reabiertoPorNombre: session.displayName,
          reabiertoPorUsuario: session.usuario,
          reabiertoAt: now,
        },
      },
    };

    const nextState: SchoolDatabaseState = {
      ...prevWithSnapshot,
      controlPeriodosLapsos: nextControl,
    };
    schoolStateRef.current = nextState;
    setSchoolState(nextState);

    if (supabaseReady) {
      const saveRes = await runTrackedSave(
        async () => pushControlPeriodosLapsosToSupabase(supabaseConfig, nextControl),
        (res) => res.ok,
        {
          savingMsg: `Reabriendo ${getLapsoLabel(lapso)}...`,
          successMsg: `${getLapsoLabel(lapso)} reabierto`,
          getError: (res) => res.error,
        }
      );
      if (!saveRes.ok) {
        return {
          ok: false,
          message: saveRes.error ?? 'Error al reabrir lapso en Supabase.',
        };
      }
    }

    return { ok: true, message: `${getLapsoLabel(lapso)} reabierto correctamente.` };
  };

  const handleCreateSchoolYearBackup = async (
    nota?: string
  ): Promise<{ ok: boolean; message?: string }> => {
    if (!session || (!hasAdminAccess(session) && session.role !== 'supervisor')) {
      return {
        ok: false,
        message: 'Solo Administrador o Supervisor pueden guardar respaldos en la BBDD.',
      };
    }

    const prevWithSnapshot = syncActiveLapsoSnapshotState(schoolStateRef.current);
    const control = resolveControlPeriodosLapsos(prevWithSnapshot);
    const now = new Date().toISOString();

    const backupEntry: HistorialPeriodoEscolar = {
      id: `hist_${control.periodoEscolarActual}_${Date.now()}`,
      periodoEscolar: control.periodoEscolarActual,
      creadoAt: now,
      creadoPorNombre: session.displayName,
      creadoPorUsuario: session.usuario,
      nota: nota?.trim() || 'Respaldo de período escolar',
      configuracionPlantel: JSON.parse(
        JSON.stringify(prevWithSnapshot.configuracionPlantel)
      ),
      plantillaActiva: JSON.parse(JSON.stringify(prevWithSnapshot.plantillaActiva)),
      maestras: JSON.parse(JSON.stringify(prevWithSnapshot.maestras)),
      profesoresExtraacademica: JSON.parse(
        JSON.stringify(prevWithSnapshot.profesoresExtraacademica ?? [])
      ),
      supervisores: JSON.parse(JSON.stringify(prevWithSnapshot.supervisores ?? [])),
      administradores: JSON.parse(
        JSON.stringify(prevWithSnapshot.administradores ?? [])
      ),
      estudiantes: JSON.parse(JSON.stringify(prevWithSnapshot.estudiantes)),
      estadosLapsos: JSON.parse(JSON.stringify(control.estadosLapsos)),
      lapsosData: JSON.parse(JSON.stringify(control.lapsosData)),
    };

    const nextHistorial = [
      backupEntry,
      ...(prevWithSnapshot.historialPeriodos ?? []),
    ];
    const nextState: SchoolDatabaseState = {
      ...prevWithSnapshot,
      historialPeriodos: nextHistorial,
    };
    schoolStateRef.current = nextState;
    setSchoolState(nextState);

    if (supabaseReady) {
      const res = await runTrackedSave(
        async () => {
          const r1 = await pushControlPeriodosLapsosToSupabase(
            supabaseConfig,
            control
          );
          if (!r1.ok) return { ok: false, error: r1.error };
          return pushHistorialPeriodosToSupabase(supabaseConfig, nextHistorial);
        },
        (r) => r.ok,
        {
          savingMsg: 'Guardando copia de seguridad...',
          successMsg: 'Copia de seguridad guardada',
          getError: (r) => r.error,
        }
      );
      if (!res.ok) {
        return {
          ok: false,
          message: res.error ?? 'No se pudo guardar el respaldo en Supabase.',
        };
      }
    }

    return {
      ok: true,
      message: `Copia de seguridad del período ${control.periodoEscolarActual} guardada en Historial.`,
    };
  };

  const handleDownloadFullBackupJson = (snapshot?: HistorialPeriodoEscolar) => {
    const stateNow = syncActiveLapsoSnapshotState(schoolStateRef.current);
    const payload = snapshot ?? {
      exportedAt: new Date().toISOString(),
      periodoEscolar: resolveControlPeriodosLapsos(stateNow).periodoEscolarActual,
      schoolState: stateNow,
    };
    const fileLabel = snapshot
      ? `boletazo_respaldo_${snapshot.periodoEscolar.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`
      : `boletazo_respaldo_completo_${resolveControlPeriodosLapsos(stateNow).periodoEscolarActual.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`;

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileLabel;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleStartNewSchoolYear = async (
    plan: NewSchoolYearPromotionPlan
  ): Promise<{ ok: boolean; message?: string }> => {
    if (!session || !hasAdminAccess(session)) {
      return {
        ok: false,
        message: 'Solo Superadministrador o Administrador pueden iniciar un nuevo período escolar.',
      };
    }

    const prevWithSnapshot = syncActiveLapsoSnapshotState(schoolStateRef.current);
    const prevControl = resolveControlPeriodosLapsos(prevWithSnapshot);
    const now = new Date().toISOString();

    let nextHistorial = prevWithSnapshot.historialPeriodos ?? [];
    if (plan.saveBackupFirst) {
      const backupEntry: HistorialPeriodoEscolar = {
        id: `hist_${prevControl.periodoEscolarActual}_${Date.now()}`,
        periodoEscolar: prevControl.periodoEscolarActual,
        creadoAt: now,
        creadoPorNombre: session.displayName,
        creadoPorUsuario: session.usuario,
        nota:
          plan.backupNote?.trim() ||
          `Cierre período ${prevControl.periodoEscolarActual}`,
        configuracionPlantel: JSON.parse(
          JSON.stringify(prevWithSnapshot.configuracionPlantel)
        ),
        plantillaActiva: JSON.parse(
          JSON.stringify(prevWithSnapshot.plantillaActiva)
        ),
        maestras: JSON.parse(JSON.stringify(prevWithSnapshot.maestras)),
        profesoresExtraacademica: JSON.parse(
          JSON.stringify(prevWithSnapshot.profesoresExtraacademica ?? [])
        ),
        supervisores: JSON.parse(
          JSON.stringify(prevWithSnapshot.supervisores ?? [])
        ),
        administradores: JSON.parse(
          JSON.stringify(prevWithSnapshot.administradores ?? [])
        ),
        estudiantes: JSON.parse(JSON.stringify(prevWithSnapshot.estudiantes)),
        estadosLapsos: JSON.parse(JSON.stringify(prevControl.estadosLapsos)),
        lapsosData: JSON.parse(JSON.stringify(prevControl.lapsosData)),
      };
      nextHistorial = [backupEntry, ...nextHistorial];
    }

    const actionMap = new Map(
      plan.studentActions.map((a) => [a.studentId, a])
    );

    const nextEstudiantes: Estudiante[] = [];
    prevWithSnapshot.estudiantes.forEach((est) => {
      const act = actionMap.get(est.id);
      if (act?.action === 'graduate_remove') return;
      const targetGrado =
        act?.action === 'promote' && act.nextGrado ? act.nextGrado : est.grado;
      nextEstudiantes.push({
        ...est,
        grado: targetGrado,
      });
    });
    nextEstudiantes.sort(compareEstudiantesByGradoAndName);

    const cleanBanco = buildGradeIndicatorsMap(prevWithSnapshot);
    const survivingIds = new Set(nextEstudiantes.map((e) => e.id));
    const prunedBanco: Partial<Record<GradoEscolar, IndicadorBase[]>> = {};
    for (const g of GRADOS_ESCOLARES) {
      prunedBanco[g] = (cleanBanco[g] ?? []).map((ind) => {
        const cleanIds = Array.isArray(ind.estudianteIds)
          ? ind.estudianteIds.filter((id) => survivingIds.has(id))
          : undefined;
        const copy: IndicadorBase = {
          id: ind.id,
          area: ind.area,
          descripcion: ind.descripcion,
          vineta: ind.vineta,
        };
        if (cleanIds !== undefined) copy.estudianteIds = cleanIds;
        return copy;
      });
    }

    const nextBoletas: BoletaInforme[] = nextEstudiantes.map((est) => {
      const gradeBank = prunedBanco[est.grado] ?? [];
      const activeMaestra = prevWithSnapshot.maestras.find(
        (m) => m.activa && getMaestraGrados(m).includes(est.grado)
      );
      return {
        id: `bol_${est.id}`,
        estudianteId: est.id,
        grado: est.grado,
        titulo: 'INFORME PEDAGÓGICO – EDUCACIÓN PRIMARIA',
        docenteNombre: activeMaestra?.nombre ?? '',
        fechaEntrega: '',
        proyectoAprendizaje: '',
        indicadores: gradeBank
          .filter((base) => doesIndicatorApplyToStudent(base, est.id))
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
    });

    const cleanPeriodo = extractPeriodoEscolarFromAnio(plan.newPeriodoEscolar);
    const nextControl: ControlPeriodosLapsos = {
      periodoEscolarActual: cleanPeriodo,
      lapsoActivo: 1,
      estadosLapsos: createDefaultEstadosLapsos(),
      lapsosData: {
        1: {
          numero: 1,
          boletas: JSON.parse(JSON.stringify(nextBoletas)),
          indicadoresBanco: JSON.parse(JSON.stringify(prunedBanco)),
          indicadoresOrdenPorGrado: JSON.parse(
            JSON.stringify(prevWithSnapshot.indicadoresOrdenPorGrado ?? {})
          ),
          indicadoresOrdenPorEstudiante: {},
          extraacademicaIndicadoresBanco: JSON.parse(
            JSON.stringify(prevWithSnapshot.extraacademicaIndicadoresBanco ?? {})
          ),
          extraacademicaEvaluaciones: {},
          instrumentosEvaluacion: JSON.parse(
            JSON.stringify(prevWithSnapshot.instrumentosEvaluacion ?? [])
          ),
          updatedAt: now,
        },
      },
    };

    const nextState: SchoolDatabaseState = {
      ...prevWithSnapshot,
      configuracionPlantel: {
        ...prevWithSnapshot.configuracionPlantel,
        anioEscolar: formatAnioEscolarWithLapso(1, cleanPeriodo),
        updatedAt: now,
      },
      estudiantes: nextEstudiantes,
      boletas: nextBoletas,
      indicadoresBanco: prunedBanco,
      indicadoresOrdenPorEstudiante: {},
      extraacademicaEvaluaciones: {},
      controlPeriodosLapsos: nextControl,
      historialPeriodos: nextHistorial,
    };
    schoolStateRef.current = nextState;
    setSchoolState(nextState);

    if (supabaseReady) {
      const saveRes = await runTrackedSave(
        async () => {
          const rHist = await pushHistorialPeriodosToSupabase(
            supabaseConfig,
            nextHistorial
          );
          if (!rHist.ok) return { ok: false, error: rHist.error };
          const rSync = await syncAllStateToSupabase(supabaseConfig, nextState);
          if (!rSync.ok) return { ok: false, error: rSync.message };
          return { ok: true };
        },
        (r) => r.ok,
        {
          savingMsg: `Iniciando período escolar ${cleanPeriodo}...`,
          successMsg: `Período escolar ${cleanPeriodo} iniciado`,
          getError: (r) => r.error,
        }
      );
      if (!saveRes.ok) {
        return {
          ok: false,
          message:
            saveRes.error ??
            'No se pudo sincronizar el nuevo período escolar con Supabase.',
        };
      }
    }

    return {
      ok: true,
      message: `Nuevo período escolar ${cleanPeriodo} iniciado en 1er Lapso con ${nextEstudiantes.length} estudiantes.`,
    };
  };

  const getWorkspaceTargetLabel = (
    tab: WorkspaceTab,
    sec?: WorkspaceSection
  ): string => {
    if (tab === 'editor') return 'Editar Plantilla';
    if (tab === 'supabase') return 'Supabase';
    if (tab === 'changelog') return 'Changelog';
    switch (sec) {
      case 'todas_boletas':
        return 'Todas las boletas';
      case 'indicadores':
        return 'Indicadores por grado';
      case 'revision_indicadores':
        return 'Revisión de indicadores';
      case 'lapsos_historial':
        return session.role === 'teacher' || session.role === 'extraacademica'
          ? 'Historial escolar'
          : 'Lapsos e Historial';
      case 'plantel_maestras':
        return 'Perfiles';
      case 'importar_pdfs':
        return 'Importar PDFs (Nóminas)';
      case 'instrumentos_beta':
        return 'Instrumentos (Beta)';
      case 'extraacademica_evaluar':
        return 'Evaluar estudiantes';
      case 'extraacademica_indicadores':
        return 'Indicadores del grado';
      case 'boletas':
      default:
        return 'Estudiantes y Boletas';
    }
  };

  const handleLogout = () => {
    runWithUnsavedGuard('Cerrar sesión', () => {
      unsavedChangesRef.current = null;
      setSession(null);
      setGlobalSearchQuery('');
      setMobileSidebarOpen(false);
      navigate(APP_ROUTES.login, { replace: true });
    });
  };

  const navigateToSection = (
    sec: WorkspaceSection,
    targetGrado?: GradoEscolar | null
  ) => {
    const performNavigate = () => {
      if (sec === 'lapsos_historial') {
        navigate(APP_ROUTES.lapsosHistorial);
        return;
      }
      if (session.role === 'extraacademica') {
        if (sec === 'extraacademica_indicadores') {
          navigate(getExtraIndicadoresRoute(targetGrado ?? undefined));
        } else {
          navigate(getExtraEvaluarRoute(targetGrado ?? undefined));
        }
        return;
      }
      if (
        !hasAdminAccess(session) &&
        session.role !== 'supervisor' &&
        sec === 'revision_indicadores'
      ) {
        navigate(APP_ROUTES.boletas);
        return;
      }
      if (
        !hasAdminAccess(session) &&
        (sec === 'plantel_maestras' || sec === 'importar_pdfs')
      ) {
        navigate(APP_ROUTES.boletas);
        return;
      }
      if (!isSuperAdminSession(session) && sec === 'instrumentos_beta') {
        navigate(APP_ROUTES.boletas);
        return;
      }
      navigate(getRouteForWorkspace('boletas', sec));
    };

    const isSameSection =
      effectiveTab === 'boletas' &&
      sec === schoolSection &&
      !showBoletaHeaderEditor &&
      !showTeacherProfileEditor;
    if (isSameSection) {
      performNavigate();
      return;
    }

    runWithUnsavedGuard(
      getWorkspaceTargetLabel('boletas', sec),
      performNavigate
    );
  };

  const isNotFoundRoute = parsedRoute.kind === 'not_found';

  return (
    <div className="h-[100dvh] w-full flex flex-col overflow-hidden bg-slate-100">
      <input
        ref={jsonInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleImportJsonFile}
        className="hidden"
      />

      <HeaderBar
        session={session}
        estudiantes={schoolState.estudiantes}
        boletas={schoolState.boletas}
        globalSearchQuery={globalSearchQuery}
        onChangeGlobalSearchQuery={setGlobalSearchQuery}
        onSelectStudentFromGlobalSearch={(student) => {
          const studentTargetLabel = `Boleta de ${student.nombres} ${student.apellidos}`;
          runWithUnsavedGuard(studentTargetLabel, () => {
            if (session.role === 'extraacademica') {
              navigate(getExtraEvaluarRoute(student.grado, student.id));
            } else {
              navigate(getStudentBoletaRoute(student.id));
            }
          });
        }}
        activeTab={effectiveTab}
        schoolSection={schoolSection}
        activeLapso={activeLapso}
        isActiveLapsoClosed={isActiveLapsoClosed}
        desktopSidebarOpen={desktopSidebarOpen}
        onToggleDesktopSidebar={() => setDesktopSidebarOpen((v) => !v)}
        onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        onLogout={handleLogout}
        notifications={teacherNotifications}
        seenNotificationVersions={seenNotificationVersions}
        onMarkNotificationSeen={handleMarkNotificationSeen}
        onMarkAllNotificationsSeen={handleMarkAllNotificationsSeen}
        onAcceptNotification={(notif) =>
          handleAcceptIndicatorRecommendation({
            scope: notif.scope,
            grado: notif.grado,
            indicatorId: notif.indicatorId,
            materia: notif.materia,
          })
        }
        onApplyNotificationCorrection={(notif, correctedText) =>
          handleUseCorrectionAsIndicator({
            scope: notif.scope,
            grado: notif.grado,
            indicatorId: notif.indicatorId,
            materia: notif.materia,
            correctedText,
          })
        }
        onOpenNotificationGrade={(notif) => {
          const isReviewerSession =
            hasAdminAccess(session) || session.role === 'supervisor';
          const targetLabel = isReviewerSession
            ? `Revisión de ${notif.grado}`
            : `Indicadores de ${notif.grado}`;
          runWithUnsavedGuard(targetLabel, () => {
            if (isReviewerSession) {
              navigate(getRevisionIndicadoresRoute(notif.grado));
            } else if (session.role === 'extraacademica') {
              navigate(getExtraIndicadoresRoute(notif.grado));
            } else {
              navigate(getIndicadoresRoute(notif.grado));
            }
          });
        }}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <AppSidebar
          session={session}
          plantel={schoolState.configuracionPlantel}
          studentsCount={visibleStudentsCount}
          activeTab={effectiveTab}
          schoolSection={schoolSection}
          activeLapso={activeLapso}
          isActiveLapsoClosed={isActiveLapsoClosed}
          showBoletaHeaderEditor={showBoletaHeaderEditor}
          showTeacherProfileEditor={showTeacherProfileEditor}
          desktopOpen={desktopSidebarOpen}
          mobileOpen={mobileSidebarOpen}
          onToggleDesktopOpen={() => setDesktopSidebarOpen((v) => !v)}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          onChangeTab={(tab) => {
            const performTabSwitch = () => {
              if (tab === 'supabase') {
                if (isSuperAdminSession(session)) {
                  navigate(getRouteForWorkspace(tab, 'boletas'));
                }
                return;
              }
              if (hasAdminAccess(session)) {
                navigate(getRouteForWorkspace(tab, 'boletas'));
              }
            };
            if (tab === effectiveTab) {
              performTabSwitch();
              return;
            }
            runWithUnsavedGuard(
              getWorkspaceTargetLabel(tab),
              performTabSwitch
            );
          }}
          onSelectSchoolSection={(sec) => navigateToSection(sec)}
          onOpenBoletaHeaderPanel={handleOpenBoletaHeaderPanel}
          onOpenTeacherProfilePanel={handleOpenTeacherProfilePanel}
          onLogout={handleLogout}
        />

        <main className="flex-1 min-w-0 flex flex-col min-h-0 overflow-hidden">
          <AppErrorBoundary
            resetKey={`${location.pathname}|${effectiveTab}|${schoolSection}|${activeLapso}`}
            onGoHome={() =>
              navigate(getDefaultRouteForSession(session), { replace: true })
            }
          >
          {isNotFoundRoute ? (
            <div className="flex-1 flex items-center justify-center p-6">
              <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 text-center space-y-4 shadow-xs">
                <div className="text-xs font-bold uppercase tracking-wider text-blue-700">
                  Error 404
                </div>
                <h1 className="text-lg font-bold text-slate-900">
                  Ruta no encontrada
                </h1>
                <p className="text-xs text-slate-600 leading-relaxed">
                  La dirección <span className="font-mono-code font-semibold text-slate-800">{location.pathname}</span> no corresponde a ninguna vista de Boletazo.
                </p>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      navigate(getDefaultRouteForSession(session), {
                        replace: true,
                      })
                    }
                    className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
                  >
                    {session.role === 'extraacademica'
                      ? 'Volver a Evaluación extraacadémica'
                      : 'Volver a Estudiantes y Boletas'}
                  </button>
                </div>
              </div>
            </div>
          ) : effectiveTab === 'boletas' && schoolSection === 'lapsos_historial' ? (
            <LapsosHistorialView
              session={session}
              controlPeriodosLapsos={activeControlPeriodos}
              historialPeriodos={schoolState.historialPeriodos ?? []}
              estudiantes={schoolState.estudiantes}
              onSwitchActiveLapso={
                hasAdminAccess(session)
                  ? handleRequestSwitchActiveLapso
                  : undefined
              }
              onCloseLapso={handleCloseLapso}
              onReopenLapso={handleReopenLapso}
              onCreateSchoolYearBackup={handleCreateSchoolYearBackup}
              onDownloadBackupJson={handleDownloadFullBackupJson}
              onStartNewSchoolYear={
                hasAdminAccess(session) ? handleStartNewSchoolYear : undefined
              }
            />
          ) : effectiveTab === 'boletas' &&
            schoolSection === 'revision_indicadores' &&
            (hasAdminAccess(session) || session.role === 'supervisor') ? (
            <RevisionIndicadoresView
              session={session}
              maestras={schoolState.maestras}
              profesoresExtraacademica={schoolState.profesoresExtraacademica ?? []}
              gradeIndicatorsBank={gradeIndicatorsBank}
              extraIndicadoresBanco={schoolState.extraacademicaIndicadoresBanco ?? {}}
              indicadoresOrdenPorGrado={schoolState.indicadoresOrdenPorGrado ?? {}}
              activeLapso={activeLapso}
              isReadOnlyLapso={isReadOnlyLapso}
              initialOpenGrado={revisionRouteGrado}
              onSaveIndicatorSupervisorReview={handleSaveIndicatorSupervisorReview}
              onUseCorrectionAsIndicator={
                hasAdminAccess(session) ? handleUseCorrectionAsIndicator : undefined
              }
              onReportUnsavedChanges={handleReportUnsavedChanges}
              onGuardUnsavedAction={runWithUnsavedGuard}
            />
          ) : session.role === 'extraacademica' ? (
            <ExtraacademicaWorkspaceView
              session={session}
              estudiantes={schoolState.estudiantes}
              extraIndicadoresBanco={
                schoolState.extraacademicaIndicadoresBanco ?? {}
              }
              extraEvaluaciones={schoolState.extraacademicaEvaluaciones ?? {}}
              activeSection={
                schoolSection === 'extraacademica_indicadores'
                  ? 'extraacademica_indicadores'
                  : 'extraacademica_evaluar'
              }
              onChangeSection={navigateToSection}
              routeGrado={extraRouteGrado}
              onChangeRouteGrado={(grado, section) => {
                if (section === 'extraacademica_indicadores') {
                  navigate(getExtraIndicadoresRoute(grado));
                } else {
                  navigate(getExtraEvaluarRoute(grado));
                }
              }}
              selectedStudentIdFromUrl={extraRouteStudentId}
              onSelectStudentIdInUrl={(studentId, grado) => {
                navigate(
                  getExtraEvaluarRoute(grado, studentId ?? undefined)
                );
              }}
              onSaveExtraIndicatorsBank={handleSaveExtraIndicatorsBank}
              onAddExtraIndicatorToGrades={handleAddExtraIndicatorToGrades}
              onUpdateExtraIndicatorAcrossGrades={handleUpdateExtraIndicatorAcrossGrades}
              onUpdateExtraEvaluacion={handleUpdateExtraEvaluacion}
              activeLapso={activeLapso}
              isActiveLapsoClosed={isActiveLapsoClosed}
              isReadOnlyLapso={isReadOnlyLapso}
              onUseExtraCorrectionAsIndicator={(params) =>
                handleUseCorrectionAsIndicator({
                  scope: 'extra',
                  ...params,
                })
              }
              onAcceptExtraRecommendation={(params) =>
                handleAcceptIndicatorRecommendation({
                  scope: 'extra',
                  ...params,
                })
              }
              supabaseSyncError={supabaseSyncError}
              onDismissSupabaseSyncError={() => setSupabaseSyncError(null)}
              onReportUnsavedChanges={handleReportUnsavedChanges}
              onGuardUnsavedAction={runWithUnsavedGuard}
            />
          ) : effectiveTab === 'boletas' && (
            <SchoolBoletasView
              session={session}
              plantel={schoolState.configuracionPlantel}
              maestras={schoolState.maestras}
              estudiantes={schoolState.estudiantes}
              boletas={schoolState.boletas}
              gradeIndicatorsBank={gradeIndicatorsBank}
              activeTemplate={doc}
              activeSection={
                (!hasAdminAccess(session) &&
                  (schoolSection === 'plantel_maestras' ||
                    schoolSection === 'importar_pdfs')) ||
                (!isSuperAdminSession(session) &&
                  schoolSection === 'instrumentos_beta') ||
                schoolSection === 'revision_indicadores'
                  ? 'boletas'
                  : schoolSection
              }
              onChangeSection={navigateToSection}
              showBoletaHeaderEditor={showBoletaHeaderEditor}
              onToggleBoletaHeaderEditor={handleOpenBoletaHeaderPanel}
              onCloseBoletaHeaderEditor={() =>
                runWithUnsavedGuard('Estudiantes y Boletas', () =>
                  navigate(APP_ROUTES.boletas)
                )
              }
              showTeacherProfileEditor={showTeacherProfileEditor}
              onToggleTeacherProfileEditor={handleOpenTeacherProfilePanel}
              onCloseTeacherProfileEditor={() =>
                runWithUnsavedGuard('Estudiantes y Boletas', () =>
                  navigate(APP_ROUTES.boletas)
                )
              }
              onUpdatePlantel={handleUpdatePlantel}
              onSaveAdminUsername={
                isSuperAdminSession(session) ? handleSaveAdminUsername : undefined
              }
              onVerifyAdminInDb={
                isSuperAdminSession(session) ? handleVerifyAdminInDb : undefined
              }
              onSaveMaestra={handleSaveMaestra}
              onDeleteMaestra={handleDeleteMaestra}
              onVerifyAndRepairTeachersInDb={
                hasAdminAccess(session)
                  ? handleVerifyAndRepairTeachersInDb
                  : undefined
              }
              onUpdateOwnTeacherProfile={handleUpdateOwnTeacherProfile}
              onUpdateGradeBoletaDefaults={handleUpdateGradeBoletaDefaults}
              onUpdateGradeFechaEntrega={handleUpdateGradeFechaEntrega}
              onSaveGradeIndicatorsBank={handleSaveGradeIndicatorsBank}
              onAddIndicatorToGrades={handleAddIndicatorToGrades}
              onUpdateIndicatorAcrossGrades={handleUpdateIndicatorAcrossGrades}
              onCreateStudent={handleCreateStudent}
              onUpdateStudent={handleUpdateStudent}
              onUpdateBoleta={handleUpdateBoleta}
              onDeleteStudent={handleDeleteStudent}
              globalSearchQuery={globalSearchQuery}
              onChangeGlobalSearchQuery={setGlobalSearchQuery}
              selectedStudentId={selectedStudentId}
              onSelectStudentId={(id) => {
                if (id) {
                  navigate(getStudentBoletaRoute(id));
                } else {
                  navigate(APP_ROUTES.boletas);
                }
              }}
              routeGradeFilter={routeGradeFilter}
              onRouteChangeGradeFilter={(grado) => {
                navigate(getGradeBoletasRoute(grado));
              }}
              routeBankGrade={routeBankGrade}
              onRouteChangeBankGrade={(grado) => {
                navigate(getIndicadoresRoute(grado));
              }}
              onOpenTemplateEditor={
                hasAdminAccess(session)
                  ? () =>
                      runWithUnsavedGuard('Editar Plantilla', () =>
                        navigate(APP_ROUTES.plantilla)
                      )
                  : undefined
              }
              onRepairBoletaTable={
                hasAdminAccess(session)
                  ? () => handleRepairTables(false)
                  : undefined
              }
              supabaseReady={supabaseReady}
              supabaseSyncError={supabaseSyncError}
              onDismissSupabaseSyncError={() => setSupabaseSyncError(null)}
              onSyncDatabaseBeforeCheck={
                hasAdminAccess(session)
                  ? handleSyncDatabaseBeforeCheck
                  : undefined
              }
              onBatchImportPdfRosters={
                hasAdminAccess(session)
                  ? handleBatchImportPdfRosters
                  : undefined
              }
              onRetrySyncAllToSupabase={
                supabaseReady
                  ? async () => {
                      const res = await syncAllStateToSupabase(supabaseConfig, {
                        ...schoolStateRef.current,
                        indicadoresBanco: buildGradeIndicatorsMap(
                          schoolStateRef.current
                        ),
                      });
                      if (res.ok) {
                        setSupabaseSyncError(null);
                      } else {
                        setSupabaseSyncError(res.message);
                      }
                      return res;
                    }
                  : undefined
              }
              onOpenClearDatabaseModal={
                isSuperAdminSession(session)
                  ? () => setClearDbModalOpen(true)
                  : undefined
              }
              instrumentosEvaluacion={schoolState.instrumentosEvaluacion ?? []}
              onSaveInstrumentoEvaluacion={
                isSuperAdminSession(session)
                  ? handleSaveInstrumentoEvaluacion
                  : undefined
              }
              onDeleteInstrumentoEvaluacion={
                isSuperAdminSession(session)
                  ? handleDeleteInstrumentoEvaluacion
                  : undefined
              }
              administradores={schoolState.administradores ?? []}
              onSaveAdministrador={
                isSuperAdminSession(session) ? handleSaveAdministrador : undefined
              }
              onDeleteAdministrador={
                isSuperAdminSession(session) ? handleDeleteAdministrador : undefined
              }
              profesoresExtraacademica={
                schoolState.profesoresExtraacademica ?? []
              }
              supervisores={schoolState.supervisores ?? []}
              extraIndicadoresBanco={
                schoolState.extraacademicaIndicadoresBanco ?? {}
              }
              extraEvaluaciones={schoolState.extraacademicaEvaluaciones ?? {}}
              indicadoresOrdenPorGrado={
                schoolState.indicadoresOrdenPorGrado ?? {}
              }
              indicadoresOrdenPorEstudiante={
                schoolState.indicadoresOrdenPorEstudiante ?? {}
              }
              onSaveGradeIndicatorsOrder={handleSaveGradeIndicatorsOrder}
              onSaveStudentIndicatorsOrder={handleSaveStudentIndicatorsOrder}
              onSaveProfesorExtra={
                hasAdminAccess(session) ? handleSaveProfesorExtra : undefined
              }
              onDeleteProfesorExtra={
                hasAdminAccess(session) ? handleDeleteProfesorExtra : undefined
              }
              onSaveSupervisor={
                hasAdminAccess(session) ? handleSaveSupervisor : undefined
              }
              onDeleteSupervisor={
                hasAdminAccess(session) ? handleDeleteSupervisor : undefined
              }
              onSaveExtraIndicatorsBank={
                hasAdminAccess(session) || session.role === 'supervisor'
                  ? handleSaveExtraIndicatorsBank
                  : undefined
              }
              onAddExtraIndicatorToGrades={
                hasAdminAccess(session) || session.role === 'supervisor'
                  ? handleAddExtraIndicatorToGrades
                  : undefined
              }
              onUpdateExtraIndicatorAcrossGrades={
                hasAdminAccess(session) || session.role === 'supervisor'
                  ? handleUpdateExtraIndicatorAcrossGrades
                  : undefined
              }
              onUpdateExtraEvaluacion={
                hasAdminAccess(session) || session.role === 'supervisor'
                  ? handleUpdateExtraEvaluacion
                  : undefined
              }
              activeLapso={activeLapso}
              isActiveLapsoClosed={isActiveLapsoClosed}
              isReadOnlyLapso={isReadOnlyLapso}
              onSwitchActiveLapso={
                hasAdminAccess(session)
                  ? handleRequestSwitchActiveLapso
                  : undefined
              }
              onTransferStudents={
                hasAdminAccess(session) || session.role === 'supervisor'
                  ? handleTransferStudents
                  : undefined
              }
              onSaveIndicatorSupervisorReview={
                hasAdminAccess(session) || session.role === 'supervisor'
                  ? handleSaveIndicatorSupervisorReview
                  : undefined
              }
              onUseCorrectionAsIndicator={handleUseCorrectionAsIndicator}
              onAcceptIndicatorRecommendation={handleAcceptIndicatorRecommendation}
              auditoriaActualizaciones={
                hasAdminAccess(session)
                  ? schoolState.auditoriaActualizaciones
                  : undefined
              }
              onReportUnsavedChanges={handleReportUnsavedChanges}
              onGuardUnsavedAction={runWithUnsavedGuard}
            />
          )}

      {!isNotFoundRoute && effectiveTab === 'editor' && hasAdminAccess(session) && (
        <>
          {(() => {
            const pageDims = getPageDimensionsMm(doc.page);
            const docTables = doc.elements.filter(
              (el): el is TableElement => el.type === 'table'
            );
            const hasTableInDoc = docTables.length > 0;
            const hasDisorderedTable = docTables.some((t) =>
              isTableDisordered(t, doc.page)
            );
            return (
              <FormatToolbar
                templateName={doc.name}
                onChangeTemplateName={(name) => setDoc((prev) => ({ ...prev, name }))}
                paperPreset={doc.page.preset}
                orientation={doc.page.orientation}
                pageMargins={doc.page.margins}
                pageWidthMm={pageDims.widthMm}
                pageHeightMm={pageDims.heightMm}
                onChangePaperPreset={handleChangePaperPreset}
                onChangeOrientation={handleChangeOrientation}
                onUpdateMargins={(margins) => handleUpdatePage({ margins })}
                zoom={zoom}
                onChangeZoom={setZoom}
                showGrid={showGrid}
                onToggleGrid={() => setShowGrid((v) => !v)}
                previewWithData={previewWithData}
                onTogglePreviewWithData={() => setPreviewWithData((v) => !v)}
                canUndo={historyPast.length > 0}
                canRedo={historyFuture.length > 0}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onInsertText={handleInsertText}
                onInsertImage={handleInsertImage}
                onInsertTable={handleInsertTable}
                onInsertLine={handleInsertLine}
                onInsertRect={handleInsertRect}
                onInsertDynamicField={handleInsertDynamicField}
                activeTextStyle={activeTextStyle}
                activeFillColor={activeFillColor}
                hasTextSelection={hasTextSelection}
                onUpdateTextStyle={handleUpdateTextStyle}
                onUpdateFillColor={handleUpdateFillColor}
                onOpenTemplates={() => {
                  setTemplatesModalOpen(true);
                  if (supabaseReady) {
                    void fetchAllPlantillasFromSupabase(supabaseConfig).then((listRes) => {
                      if (listRes.ok && listRes.plantillas) {
                        setRemotePlantillas(listRes.plantillas);
                      }
                    });
                  }
                }}
                onSaveTemplate={handleSaveTemplateLocalAndRemote}
                onImportJson={() => jsonInputRef.current?.click()}
                onExportJson={() => exportTemplateAsJsonFile(doc)}
                onOpenPhpExport={() => setPhpModalOpen(true)}
                justSaved={justSaved}
                templateSaveError={templateSaveError}
                hasTableInDoc={hasTableInDoc}
                hasDisorderedTable={hasDisorderedTable}
                onRepairTables={() => handleRepairTables(true)}
              />
            );
          })()}

          {/* Selector móvil entre Lienzo y Panel de Propiedades (< lg) */}
          <div className="lg:hidden bg-white border-b border-slate-200 px-3 py-1.5 shrink-0">
            <div className="grid grid-cols-2 gap-1 p-0.5 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setMobileEditorPane('lienzo')}
                className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  mobileEditorPane === 'lienzo'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Hoja / Lienzo
              </button>
              <button
                type="button"
                onClick={() => setMobileEditorPane('inspector')}
                className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  mobileEditorPane === 'inspector'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Propiedades y Campos
              </button>
            </div>
          </div>

          <div className="flex-1 flex min-h-0 overflow-hidden">
            <div
              className={`flex-1 min-w-0 min-h-0 ${
                mobileEditorPane === 'lienzo' ? 'flex' : 'hidden lg:flex'
              }`}
            >
              <CanvasWorkspace
                page={doc.page}
                elements={doc.elements}
                sampleData={editorSampleData}
                zoom={zoom}
                showGrid={showGrid}
                previewWithData={previewWithData}
                selectedId={selectedId}
                selectedCell={selectedCell}
                onSelectElement={setSelectedId}
                onSelectCell={setSelectedCell}
                onUpdateElement={handleUpdateElement}
                onUpdateTextContent={(id, content) =>
                  setDoc((prev) => ({
                    ...prev,
                    elements: prev.elements.map((el) =>
                      el.id === id && el.type === 'text' ? { ...el, content } : el
                    ),
                  }))
                }
                onUpdateCellContent={handleUpdateTableCellContent}
                onCommitHistorySnapshot={commitHistorySnapshot}
              />
            </div>

            <InspectorSidebar
              className={
                mobileEditorPane === 'inspector' ? 'flex' : 'hidden lg:flex'
              }
              page={doc.page}
              elements={doc.elements}
              selectedElement={selectedElement}
              selectedCell={selectedCell}
              sampleData={editorSampleData}
              onSelectElement={(id) => {
                setSelectedId(id);
                setSelectedCell(null);
              }}
              onUpdateElement={handleUpdateElement}
              onDuplicateElement={handleDuplicateElement}
              onDeleteElement={handleDeleteElement}
              onMoveLayer={handleMoveLayer}
              onUpdatePage={handleUpdatePage}
              onUpdateSampleData={(key, value) =>
                setDoc((prev) => ({
                  ...prev,
                  sampleData: { ...prev.sampleData, [key]: value },
                }))
              }
              onInsertDynamicField={handleInsertDynamicField}
              onModifyTableStructure={handleModifyTableStructure}
              onUpdateTableCellContent={handleUpdateTableCellContent}
              onUpdateTableCellWidth={handleUpdateTableCellWidth}
              onUpdateTableColWidth={handleUpdateTableColWidth}
              onUpdateTableRowHeight={handleUpdateTableRowHeight}
            />
          </div>
        </>
      )}

      {!isNotFoundRoute &&
        effectiveTab === 'supabase' &&
        isSuperAdminSession(session) && (
        <SupabaseConfigView
          config={supabaseConfig}
          isConfigured={supabaseReady}
          dbStats={{
            estudiantes: schoolState.estudiantes.length,
            boletas: schoolState.boletas.length,
            indicators: totalIndicatorsBankCount,
            maestras: schoolState.maestras.length,
          }}
          onUpdateConfig={(next) => {
            saveStoredSupabaseConfig(next);
            setSupabaseConfig(next);
          }}
          onTestConnection={() => testSupabaseConnection(supabaseConfig)}
          onPushSeedOrCurrentToSupabase={() =>
            syncAllStateToSupabase(supabaseConfig, {
              ...schoolState,
              indicadoresBanco: gradeIndicatorsBank,
            })
          }
          onPullFromSupabase={async () => {
            const res = await fetchSchoolStateFromSupabase(
              supabaseConfig,
              starterTemplates[0]
            );
            if (res.remotePlantillas) {
              setRemotePlantillas(res.remotePlantillas);
            }
            if (res.ok && res.state) {
              const fetched = res.state;
              const migrated = migrateLegacySchoolState(
                {
                  ...fetched,
                  instrumentosEvaluacion:
                    fetched.instrumentosEvaluacion !== undefined
                      ? fetched.instrumentosEvaluacion
                      : schoolState.instrumentosEvaluacion ?? [],
                },
                starterTemplates[0]
              );
              const migratedJson = JSON.stringify(migrated.plantillaActiva);
              lastRemoteTemplateJsonRef.current = migratedJson;
              hasLoadedRemoteRef.current = true;
              setSchoolState((prev) => {
                const isRemoteEmpty =
                  fetched.estudiantes.length === 0 &&
                  fetched.boletas.length === 0 &&
                  fetched.maestras.length === 0;
                const next = reconcileBoletasWithIndicadoresBanco({
                  ...migrated,
                  indicadoresBanco:
                    fetched.indicadoresBanco !== undefined
                      ? fetched.indicadoresBanco
                      : fetched.boletas.length === 0
                        ? {}
                        : undefined,
                  administradores:
                    fetched.administradores !== undefined
                      ? migrated.administradores
                      : isRemoteEmpty
                        ? []
                        : prev.administradores ?? [],
                  profesoresExtraacademica:
                    fetched.profesoresExtraacademica !== undefined
                      ? migrated.profesoresExtraacademica
                      : isRemoteEmpty
                        ? []
                        : prev.profesoresExtraacademica ?? [],
                  supervisores:
                    fetched.supervisores !== undefined
                      ? migrated.supervisores
                      : isRemoteEmpty
                        ? []
                        : prev.supervisores ?? [],
                  extraacademicaIndicadoresBanco:
                    fetched.extraacademicaIndicadoresBanco !== undefined
                      ? fetched.extraacademicaIndicadoresBanco
                      : fetched.estudiantes.length === 0 &&
                          fetched.boletas.length === 0
                        ? {}
                        : prev.extraacademicaIndicadoresBanco ?? {},
                  extraacademicaEvaluaciones:
                    fetched.extraacademicaEvaluaciones !== undefined
                      ? fetched.extraacademicaEvaluaciones
                      : fetched.estudiantes.length === 0 &&
                          fetched.boletas.length === 0
                        ? {}
                        : prev.extraacademicaEvaluaciones ?? {},
                  indicadoresOrdenPorGrado:
                    fetched.indicadoresOrdenPorGrado !== undefined
                      ? fetched.indicadoresOrdenPorGrado
                      : isRemoteEmpty
                        ? {}
                        : prev.indicadoresOrdenPorGrado ?? {},
                  indicadoresOrdenPorEstudiante:
                    fetched.indicadoresOrdenPorEstudiante !== undefined
                      ? fetched.indicadoresOrdenPorEstudiante
                      : isRemoteEmpty
                        ? {}
                        : prev.indicadoresOrdenPorEstudiante ?? {},
                  instrumentosEvaluacion:
                    fetched.instrumentosEvaluacion !== undefined
                      ? fetched.instrumentosEvaluacion
                      : prev.instrumentosEvaluacion ?? [],
                  controlPeriodosLapsos:
                    fetched.controlPeriodosLapsos ?? prev.controlPeriodosLapsos,
                  historialPeriodos:
                    fetched.historialPeriodos !== undefined
                      ? fetched.historialPeriodos
                      : prev.historialPeriodos ?? [],
                });
                schoolStateRef.current = next;
                return next;
              });
              return {
                ok: true,
                message: `Cargados ${migrated.estudiantes.length} estudiantes y ${migrated.maestras.length} maestras desde Supabase.`,
              };
            }
            return {
              ok: false,
              message: res.error ?? 'No se pudieron obtener datos de Supabase.',
            };
          }}
          onOpenClearDatabaseModal={() => setClearDbModalOpen(true)}
          onDownloadFullBackupJson={() => handleDownloadFullBackupJson()}
        />
      )}

      {!isNotFoundRoute && effectiveTab === 'changelog' && hasAdminAccess(session) && (
        <AdminChangelogView />
      )}
          </AppErrorBoundary>
        </main>
      </div>

      <DeveloperFooter variant="bar" />

      <SaveStatusToast
        status={saveToast.status}
        message={saveToast.message}
        onDismiss={dismissSaveToast}
      />

      {pendingLapsoSwitch && (
        <LapsoSwitchConfirmModal
          isOpen
          session={session}
          currentLapso={activeLapso}
          targetLapso={pendingLapsoSwitch.targetLapso}
          targetIsClosed={Boolean(
            activeControlPeriodos.estadosLapsos[pendingLapsoSwitch.targetLapso]?.cerrado
          )}
          estudiantes={schoolState.estudiantes}
          boletas={schoolState.boletas}
          extraIndicadoresBanco={schoolState.extraacademicaIndicadoresBanco}
          extraEvaluaciones={schoolState.extraacademicaEvaluaciones}
          indicadoresOrdenPorGrado={schoolState.indicadoresOrdenPorGrado}
          indicadoresOrdenPorEstudiante={schoolState.indicadoresOrdenPorEstudiante}
          onCancel={() => {
            const pending = pendingLapsoSwitch;
            setPendingLapsoSwitch(null);
            pending.resolve(false);
          }}
          onConfirm={() => {
            const pending = pendingLapsoSwitch;
            setPendingLapsoSwitch(null);
            void handleSwitchActiveLapso(pending.targetLapso).finally(() => {
              pending.resolve(true);
            });
          }}
          onGoToStudent={(est) => {
            if (session.role === 'extraacademica') {
              navigate(getExtraEvaluarRoute(est.grado, est.id));
            } else {
              navigate(getStudentBoletaRoute(est.id));
            }
          }}
        />
      )}

      {hasAdminAccess(session) && (
        <>
          <TemplatesModal
            isOpen={templatesModalOpen}
            onClose={() => setTemplatesModalOpen(false)}
            starterTemplates={starterTemplates}
            savedTemplates={savedTemplates}
            remotePlantillas={remotePlantillas}
            activeTemplateId={doc.id}
            onSelectTemplate={handleLoadTemplate}
            onCreateBlank={handleCreateBlank}
            onSaveCurrentAsCopy={handleSaveCurrentAsCopy}
            onDeleteSaved={(id) => setSavedTemplates(deleteSavedTemplate(id))}
            onDeleteRemote={(id) => {
              void deletePlantillaFromSupabase(supabaseConfig, id).then((res) => {
                if (res.ok) {
                  setRemotePlantillas((prev) => prev.filter((item) => item.id !== id));
                }
              });
            }}
          />

          <PhpExportModal
            isOpen={phpModalOpen}
            onClose={() => setPhpModalOpen(false)}
            document={doc}
          />
        </>
      )}

      {isSuperAdminSession(session) && (
        <ClearDatabaseModal
          isOpen={clearDbModalOpen}
          estudiantesCount={schoolState.estudiantes.length}
          boletasCount={schoolState.boletas.length}
          indicatorsCount={totalIndicatorsBankCount}
          maestrasCount={schoolState.maestras.length}
          extraTeachersCount={(schoolState.profesoresExtraacademica ?? []).length}
          supabaseReady={supabaseReady}
          onClose={() => setClearDbModalOpen(false)}
          onConfirmClear={handleClearDatabase}
        />
      )}

      <UnsavedNavigationModal
        open={Boolean(pendingUnsavedNav)}
        unsaved={pendingUnsavedNav?.unsaved ?? null}
        targetLabel={pendingUnsavedNav?.targetLabel ?? ''}
        onStayAndSave={() => setPendingUnsavedNav(null)}
        onLeaveWithoutSaving={() => {
          const pending = pendingUnsavedNav;
          if (!pending) return;
          setPendingUnsavedNav(null);
          unsavedChangesRef.current = null;
          pending.unsaved.onDiscard?.();
          pending.onConfirmLeave();
        }}
      />
    </div>
  );
}
