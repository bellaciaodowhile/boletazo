import { TemplateDocument } from './template';

export type GradoEscolar =
  | '1er Nivel'
  | '2do Nivel'
  | '3er Nivel'
  | '1er Grado'
  | '2do Grado'
  | '3er Grado'
  | '4to Grado'
  | '5to Grado'
  | '6to Grado';

export const INICIAL_NIVELES: GradoEscolar[] = [
  '1er Nivel',
  '2do Nivel',
  '3er Nivel',
];

export const GRADOS_ESCOLARES: GradoEscolar[] = [
  '1er Nivel',
  '2do Nivel',
  '3er Nivel',
  '1er Grado',
  '2do Grado',
  '3er Grado',
  '4to Grado',
  '5to Grado',
  '6to Grado',
];

export function isInicialNivel(grado: GradoEscolar | null | undefined): boolean {
  return Boolean(grado && INICIAL_NIVELES.includes(grado));
}

export function getGradoOrderIndex(grado: GradoEscolar | null | undefined): number {
  if (!grado) return 999;
  const idx = GRADOS_ESCOLARES.indexOf(grado);
  return idx === -1 ? 999 : idx;
}

export function compareEstudiantesByGradoAndName(
  a: { grado: GradoEscolar; seccion?: string; apellidos: string; nombres: string },
  b: { grado: GradoEscolar; seccion?: string; apellidos: string; nombres: string }
): number {
  const gradeDiff = getGradoOrderIndex(a.grado) - getGradoOrderIndex(b.grado);
  if (gradeDiff !== 0) return gradeDiff;

  const secDiff = (a.seccion ?? 'A').localeCompare(b.seccion ?? 'A', 'es', {
    sensitivity: 'base',
  });
  if (secDiff !== 0) return secDiff;

  const lastDiff = (a.apellidos ?? '').localeCompare(b.apellidos ?? '', 'es', {
    sensitivity: 'base',
  });
  if (lastDiff !== 0) return lastDiff;

  return (a.nombres ?? '').localeCompare(b.nombres ?? '', 'es', { sensitivity: 'base' });
}

export function compareMaestrasByGrado(
  a: { grado: GradoEscolar; nombre: string },
  b: { grado: GradoEscolar; nombre: string }
): number {
  const gradeDiff = getGradoOrderIndex(a.grado) - getGradoOrderIndex(b.grado);
  if (gradeDiff !== 0) return gradeDiff;
  return (a.nombre ?? '').localeCompare(b.nombre ?? '', 'es', { sensitivity: 'base' });
}

export type TipoCedula = 'C.E.' | 'C.I.';

export type IndicadorNivel = 'Iniciado' | 'En proceso' | 'Alcanzado' | 'Destacado';

export const NIVELES_INDICADOR: IndicadorNivel[] = [
  'Iniciado',
  'En proceso',
  'Alcanzado',
  'Destacado',
];

export interface ConfiguracionPlantel {
  id: string;
  nombrePlantel: string;
  codigoPlantel?: string;
  nombreDirectora: string;
  cargoDirectora: string;
  anioEscolar: string;
  usuarioAdmin?: string;
  updatedAt: string;
}

export interface Maestra {
  id: string;
  nombre: string;
  grado: GradoEscolar;
  grados?: GradoEscolar[]; // Permite compartir una misma maestra en varios niveles (ej. 1er, 2do y 3er Nivel de Inicial)
  usuario: string;
  activa: boolean;
  createdAt: string;
}

export function getMaestraGrados(maestra: Maestra): GradoEscolar[] {
  if (maestra.grados && maestra.grados.length > 0) {
    return maestra.grados;
  }
  if (isInicialNivel(maestra.grado)) {
    return [...INICIAL_NIVELES];
  }
  return [maestra.grado];
}

export interface Estudiante {
  id: string;
  grado: GradoEscolar;
  tipoCedula?: TipoCedula;
  cedulaEscolar?: string;
  seccion?: string;
  sexo?: 'M' | 'F' | '';
  edad?: number;
  nombres: string;
  apellidos: string;
  lugarNacimiento: string;
  fechaNacimiento: string;
  representante: string;
  createdAt: string;
}

export type IndicadorVineta = 'square' | 'check' | 'point' | 'rombo';

export const INDICADOR_VINETAS: Array<{
  value: IndicadorVineta;
  label: string;
}> = [
  { value: 'square', label: 'Square' },
  { value: 'check', label: 'Check' },
  { value: 'point', label: 'Point' },
  { value: 'rombo', label: 'Rombo' },
];

export function normalizeIndicadorVineta(
  value?: string | null
): IndicadorVineta {
  if (
    value === 'square' ||
    value === 'check' ||
    value === 'point' ||
    value === 'rombo'
  ) {
    return value;
  }
  return 'check';
}

export type EstadoRevisionIndicador = 'pendiente' | 'aprobado' | 'observacion';

export interface RevisionSupervisorIndicador {
  estado: EstadoRevisionIndicador;
  recomendacion?: string;
  revisadoPorNombre?: string;
  revisadoPorUsuario?: string;
  revisadoPorRole?: UserRole;
  revisadoAt?: string;
  corregidoPorDocenteNombre?: string;
  corregidoAt?: string;
}

export interface IndicadorBase {
  id: string;
  area: string;
  descripcion: string;
  vineta?: IndicadorVineta;
  /**
   * undefined = aplica a todos los estudiantes del grado (actuales y futuros).
   * string[] = aplica únicamente a los estudiantes con esos IDs.
   */
  estudianteIds?: string[];
  actualizadoPor?: RegistroActualizacion;
  revisionSupervisor?: RevisionSupervisorIndicador;
}

export function normalizeEstudianteIds(
  ids?: string[] | null
): string[] | undefined {
  if (!Array.isArray(ids)) return undefined;
  return Array.from(
    new Set(ids.map((id) => String(id).trim()).filter(Boolean))
  );
}

export function doesIndicatorApplyToStudent(
  indicator: Pick<IndicadorBase, 'estudianteIds'>,
  studentId: string
): boolean {
  if (!Array.isArray(indicator.estudianteIds)) return true;
  return indicator.estudianteIds.includes(studentId);
}

export interface IndicadorEvaluado {
  id: string;
  area: string;
  descripcion: string;
  nivel: IndicadorNivel | '';
  vineta?: IndicadorVineta;
}

export interface BoletaInforme {
  id: string;
  estudianteId: string;
  grado: GradoEscolar;
  titulo: string;
  docenteNombre: string;
  fechaEntrega: string;
  proyectoAprendizaje: string;
  indicadores: IndicadorEvaluado[];
  recomendaciones: string;
  updatedAt: string;
}

export type TipoInstrumentoEvaluacion =
  | 'Escala de Estimación'
  | 'Lista de Cotejo'
  | 'Rúbrica Analítica'
  | 'Registro de Observación';

export interface EscalaEstimacionColumna {
  id: string;
  codigo: string;
  etiqueta: string;
}

export interface CriterioInstrumento {
  id: string;
  aspecto: string;
  descripcion: string;
}

export interface InstrumentoEvaluacion {
  id: string;
  grado: GradoEscolar;
  titulo: string;
  tipo: TipoInstrumentoEvaluacion;
  areaAprendizaje: string;
  proyectoAprendizaje: string;
  lapso: string;
  fechaAplicacion: string;
  escalas: EscalaEstimacionColumna[];
  criterios: CriterioInstrumento[];
  observaciones?: string;
  evaluaciones?: Record<string, Record<string, string>>;
  createdAt: string;
  updatedAt: string;
}

export interface PlantillaFpdfRecord {
  id: string;
  nombre: string;
  documento: TemplateDocument;
  esActiva: boolean;
  updatedAt: string;
}

export type MateriaExtraacademica = 'Robótica' | 'Inglés' | 'Música';

export const MATERIAS_EXTRAACADEMICAS: MateriaExtraacademica[] = [
  'Robótica',
  'Inglés',
  'Música',
];

export function isMateriaExtraacademica(
  value: unknown
): value is MateriaExtraacademica {
  return value === 'Robótica' || value === 'Inglés' || value === 'Música';
}

export interface ProfesorExtraacademica {
  id: string;
  nombre: string;
  materia: MateriaExtraacademica;
  usuario: string;
  activa: boolean;
  createdAt: string;
}

export function compareProfesoresExtraacademica(
  a: { materia: MateriaExtraacademica; nombre: string },
  b: { materia: MateriaExtraacademica; nombre: string }
): number {
  const matDiff =
    MATERIAS_EXTRAACADEMICAS.indexOf(a.materia) -
    MATERIAS_EXTRAACADEMICAS.indexOf(b.materia);
  if (matDiff !== 0) return matDiff;
  return a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' });
}

export interface Supervisor {
  id: string;
  nombre: string;
  usuario: string;
  activa: boolean;
  createdAt: string;
}

export function compareSupervisores(
  a: { nombre: string },
  b: { nombre: string }
): number {
  return a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' });
}

export interface Administrador {
  id: string;
  nombre: string;
  usuario: string;
  activa: boolean;
  createdAt: string;
}

export function compareAdministradores(
  a: { nombre: string },
  b: { nombre: string }
): number {
  return a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' });
}

export type ExtraacademicaIndicadoresBanco = Partial<
  Record<MateriaExtraacademica, Partial<Record<GradoEscolar, IndicadorBase[]>>>
>;

export type ExtraacademicaEvaluacionesMap = Record<
  string,
  Record<string, IndicadorNivel | ''>
>;

export type UserRole =
  | 'superadmin'
  | 'admin'
  | 'teacher'
  | 'extraacademica'
  | 'supervisor';

export function isSuperAdminRole(role?: UserRole | null): boolean {
  return role === 'superadmin';
}

export function hasAdminRole(role?: UserRole | null): boolean {
  return role === 'superadmin' || role === 'admin';
}

export interface RegistroActualizacion {
  nombre: string;
  usuario: string;
  role: UserRole;
  updatedAt: string;
  detalle?: string;
}

export interface AuditoriaActualizaciones {
  plantel?: RegistroActualizacion;
  estudiantes?: Record<string, RegistroActualizacion>;
  boletas?: Record<string, RegistroActualizacion>;
  indicadoresBanco?: Record<string, RegistroActualizacion>;
  indicadoresEvaluados?: Record<string, RegistroActualizacion>;
  ordenPorGrado?: Partial<Record<GradoEscolar, RegistroActualizacion>>;
  ordenPorEstudiante?: Record<string, RegistroActualizacion>;
  maestras?: Record<string, RegistroActualizacion>;
  profesoresExtra?: Record<string, RegistroActualizacion>;
  supervisores?: Record<string, RegistroActualizacion>;
  administradores?: Record<string, RegistroActualizacion>;
}

export type NumeroLapso = 1 | 2 | 3;

export const LAPSO_SHORT_LABELS: Record<NumeroLapso, string> = {
  1: '1er Lapso',
  2: '2do Lapso',
  3: '3er Lapso',
};

export const LAPSOS_ESCOLARES: Array<{
  numero: NumeroLapso;
  label: string;
  shortLabel: string;
}> = [
  { numero: 1, label: '1er Lapso (Momento 1)', shortLabel: '1er Lapso' },
  { numero: 2, label: '2do Lapso (Momento 2)', shortLabel: '2do Lapso' },
  { numero: 3, label: '3er Lapso (Momento 3)', shortLabel: '3er Lapso' },
];

export function getLapsoLabel(
  lapso: NumeroLapso,
  includeMomento = false
): string {
  const item = LAPSOS_ESCOLARES.find((l) => l.numero === lapso);
  if (!item) return LAPSO_SHORT_LABELS[1];
  return includeMomento ? item.label : item.shortLabel;
}

export interface EstadoLapsoInfo {
  numero: NumeroLapso;
  cerrado: boolean;
  cerradoPorNombre?: string;
  cerradoPorUsuario?: string;
  cerradoPorRole?: UserRole;
  cerradoAt?: string;
  reabiertoPorNombre?: string;
  reabiertoPorUsuario?: string;
  reabiertoAt?: string;
}

export interface LapsoAcademicoSnapshot {
  numero: NumeroLapso;
  boletas: BoletaInforme[];
  indicadoresBanco: Partial<Record<GradoEscolar, IndicadorBase[]>>;
  indicadoresOrdenPorGrado?: Partial<Record<GradoEscolar, string[]>>;
  indicadoresOrdenPorEstudiante?: Record<string, string[]>;
  extraacademicaIndicadoresBanco?: ExtraacademicaIndicadoresBanco;
  extraacademicaEvaluaciones?: ExtraacademicaEvaluacionesMap;
  instrumentosEvaluacion?: InstrumentoEvaluacion[];
  updatedAt: string;
}

export interface ControlPeriodosLapsos {
  periodoEscolarActual: string;
  lapsoActivo: NumeroLapso;
  estadosLapsos: Record<NumeroLapso, EstadoLapsoInfo>;
  lapsosData: Partial<Record<NumeroLapso, LapsoAcademicoSnapshot>>;
}

export interface HistorialPeriodoEscolar {
  id: string;
  periodoEscolar: string;
  creadoAt: string;
  creadoPorNombre: string;
  creadoPorUsuario: string;
  nota?: string;
  configuracionPlantel: ConfiguracionPlantel;
  plantillaActiva: TemplateDocument;
  maestras: Maestra[];
  profesoresExtraacademica: ProfesorExtraacademica[];
  supervisores: Supervisor[];
  administradores?: Administrador[];
  estudiantes: Estudiante[];
  estadosLapsos: Record<NumeroLapso, EstadoLapsoInfo>;
  lapsosData: Partial<Record<NumeroLapso, LapsoAcademicoSnapshot>>;
}

export function extractPeriodoEscolarFromAnio(anioEscolar?: string): string {
  const raw = (anioEscolar ?? '').trim();
  const match = raw.match(/(\d{4}\s*[-/]\s*\d{4})/);
  if (match) {
    return match[1].replace(/\s+/g, '');
  }
  return raw || '2025-2026';
}

export function detectLapsoFromAnioEscolar(anioEscolar?: string): NumeroLapso {
  const norm = (anioEscolar ?? '').toLowerCase();
  if (/\b(3er|tercer|momento\s*3|lapso\s*3)\b/.test(norm)) return 3;
  if (/\b(2do|segundo|momento\s*2|lapso\s*2)\b/.test(norm)) return 2;
  return 1;
}

export function formatAnioEscolarWithLapso(
  lapso: NumeroLapso,
  periodoEscolar: string
): string {
  const lapsoText =
    lapso === 1 ? '1er LAPSO' : lapso === 2 ? '2do LAPSO' : '3er LAPSO';
  const cleanPeriodo = extractPeriodoEscolarFromAnio(periodoEscolar);
  return `${lapsoText}, AÑO ESCOLAR ${cleanPeriodo}`;
}

export function createDefaultEstadosLapsos(): Record<NumeroLapso, EstadoLapsoInfo> {
  return {
    1: { numero: 1, cerrado: false },
    2: { numero: 2, cerrado: false },
    3: { numero: 3, cerrado: false },
  };
}

export type WorkspaceSection =
  | 'boletas'
  | 'todas_boletas'
  | 'indicadores'
  | 'revision_indicadores'
  | 'lapsos_historial'
  | 'plantel_maestras'
  | 'importar_pdfs'
  | 'instrumentos_beta'
  | 'extraacademica_evaluar'
  | 'extraacademica_indicadores';

export interface UserSession {
  role: UserRole;
  displayName: string;
  usuario: string;
  grado: GradoEscolar | null; // null para Superadministrador, Administrador, Supervisor y Extraacadémica; grado principal para Maestra
  grados?: GradoEscolar[]; // Para maestra compartida (ej. los 3 niveles de Educación Inicial)
  maestraId?: string;
  materiaExtraacademica?: MateriaExtraacademica;
  extraTeacherId?: string;
  supervisorId?: string;
  adminId?: string;
}

export function isSuperAdminSession(session?: UserSession | null): boolean {
  return session?.role === 'superadmin';
}

export function hasAdminAccess(session?: UserSession | null): boolean {
  return session?.role === 'superadmin' || session?.role === 'admin';
}

export function getSessionGrados(session: UserSession | null): GradoEscolar[] {
  if (!session) return [];
  if (
    hasAdminAccess(session) ||
    session.role === 'extraacademica' ||
    session.role === 'supervisor'
  ) {
    return [...GRADOS_ESCOLARES];
  }
  if (session.grados && session.grados.length > 0) {
    return session.grados;
  }
  if (session.grado) {
    return isInicialNivel(session.grado) ? [...INICIAL_NIVELES] : [session.grado];
  }
  return [];
}

export function hasSessionGradeAccess(
  session: UserSession | null,
  grado: GradoEscolar
): boolean {
  if (!session) return false;
  if (
    hasAdminAccess(session) ||
    session.role === 'extraacademica' ||
    session.role === 'supervisor'
  ) {
    return true;
  }
  return getSessionGrados(session).includes(grado);
}

export interface SchoolDatabaseState {
  configuracionPlantel: ConfiguracionPlantel;
  maestras: Maestra[];
  profesoresExtraacademica?: ProfesorExtraacademica[];
  supervisores?: Supervisor[];
  administradores?: Administrador[];
  estudiantes: Estudiante[];
  boletas: BoletaInforme[];
  indicadoresBanco?: Partial<Record<GradoEscolar, IndicadorBase[]>>;
  indicadoresOrdenPorGrado?: Partial<Record<GradoEscolar, string[]>>;
  indicadoresOrdenPorEstudiante?: Record<string, string[]>;
  extraacademicaIndicadoresBanco?: ExtraacademicaIndicadoresBanco;
  extraacademicaEvaluaciones?: ExtraacademicaEvaluacionesMap;
  instrumentosEvaluacion?: InstrumentoEvaluacion[];
  auditoriaActualizaciones?: AuditoriaActualizaciones;
  controlPeriodosLapsos?: ControlPeriodosLapsos;
  historialPeriodos?: HistorialPeriodoEscolar[];
  plantillaActiva: TemplateDocument;
}

export interface SupabaseConnectionConfig {
  url: string;
  anonKey: string;
}

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchesStudentGlobalSearch(
  est: Estudiante,
  boleta: BoletaInforme | undefined,
  rawQuery: string
): boolean {
  const normalizedQuery = normalizeSearchText(rawQuery);
  if (!normalizedQuery) return true;

  const tokens = normalizedQuery.split(' ').filter(Boolean);
  const tipoCed = est.tipoCedula ?? 'C.E.';
  const tipoCedCompact = tipoCed.replace(/\./g, '').toLowerCase();
  const cedulaRaw = est.cedulaEscolar ?? '';
  const cedulaDigits = cedulaRaw.replace(/\D/g, '');

  const searchableCorpus = normalizeSearchText(
    [
      est.nombres,
      est.apellidos,
      `${est.nombres} ${est.apellidos}`,
      `${est.apellidos} ${est.nombres}`,
      est.grado,
      est.seccion ?? 'A',
      `seccion ${est.seccion ?? 'A'}`,
      tipoCed,
      tipoCedCompact,
      `${tipoCedCompact} ${cedulaRaw}`,
      `${tipoCed} ${cedulaRaw}`,
      cedulaRaw,
      cedulaDigits,
      est.fechaNacimiento,
      est.lugarNacimiento,
      est.representante,
      est.sexo === 'M' ? 'masculino m' : est.sexo === 'F' ? 'femenino f' : '',
      typeof est.edad === 'number' ? `${est.edad} anos` : '',
      boleta?.docenteNombre ?? '',
      boleta?.fechaEntrega ?? '',
      boleta?.proyectoAprendizaje ?? '',
      boleta?.recomendaciones ?? '',
      boleta?.titulo ?? '',
    ].join(' ')
  );

  return tokens.every((tok) => searchableCorpus.includes(tok));
}
