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

  const lastDiff = a.apellidos.localeCompare(b.apellidos, 'es', {
    sensitivity: 'base',
  });
  if (lastDiff !== 0) return lastDiff;

  return a.nombres.localeCompare(b.nombres, 'es', { sensitivity: 'base' });
}

export function compareMaestrasByGrado(
  a: { grado: GradoEscolar; nombre: string },
  b: { grado: GradoEscolar; nombre: string }
): number {
  const gradeDiff = getGradoOrderIndex(a.grado) - getGradoOrderIndex(b.grado);
  if (gradeDiff !== 0) return gradeDiff;
  return a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' });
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

export type ExtraacademicaIndicadoresBanco = Partial<
  Record<MateriaExtraacademica, Partial<Record<GradoEscolar, IndicadorBase[]>>>
>;

export type ExtraacademicaEvaluacionesMap = Record<
  string,
  Record<string, IndicadorNivel | ''>
>;

export type UserRole = 'admin' | 'teacher' | 'extraacademica' | 'supervisor';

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
}

export type WorkspaceSection =
  | 'boletas'
  | 'todas_boletas'
  | 'indicadores'
  | 'plantel_maestras'
  | 'importar_pdfs'
  | 'instrumentos_beta'
  | 'extraacademica_evaluar'
  | 'extraacademica_indicadores';

export interface UserSession {
  role: UserRole;
  displayName: string;
  usuario: string;
  grado: GradoEscolar | null; // null para Administrador, Supervisor y Extraacadémica; grado principal para Maestra
  grados?: GradoEscolar[]; // Para maestra compartida (ej. los 3 niveles de Educación Inicial)
  maestraId?: string;
  materiaExtraacademica?: MateriaExtraacademica;
  extraTeacherId?: string;
  supervisorId?: string;
}

export function getSessionGrados(session: UserSession | null): GradoEscolar[] {
  if (!session) return [];
  if (
    session.role === 'admin' ||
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
    session.role === 'admin' ||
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
  estudiantes: Estudiante[];
  boletas: BoletaInforme[];
  indicadoresBanco?: Partial<Record<GradoEscolar, IndicadorBase[]>>;
  indicadoresOrdenPorGrado?: Partial<Record<GradoEscolar, string[]>>;
  indicadoresOrdenPorEstudiante?: Record<string, string[]>;
  extraacademicaIndicadoresBanco?: ExtraacademicaIndicadoresBanco;
  extraacademicaEvaluaciones?: ExtraacademicaEvaluacionesMap;
  instrumentosEvaluacion?: InstrumentoEvaluacion[];
  auditoriaActualizaciones?: AuditoriaActualizaciones;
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
