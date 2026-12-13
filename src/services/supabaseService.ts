import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  Administrador,
  AuditoriaActualizaciones,
  BoletaInforme,
  ConfiguracionPlantel,
  ControlPeriodosLapsos,
  CriterioInstrumento,
  EscalaEstimacionColumna,
  Estudiante,
  ExtraacademicaEvaluacionesMap,
  ExtraacademicaIndicadoresBanco,
  GradoEscolar,
  HistorialPeriodoEscolar,
  IndicadorBase,
  IndicadorEvaluado,
  InstrumentoEvaluacion,
  Maestra,
  NumeroLapso,
  ProfesorExtraacademica,
  SchoolDatabaseState,
  SupabaseConnectionConfig,
  Supervisor,
  TipoInstrumentoEvaluacion,
  compareAdministradores,
  compareEstudiantesByGradoAndName,
  compareMaestrasByGrado,
  compareProfesoresExtraacademica,
  compareSupervisores,
  createDefaultEstadosLapsos,
  isMateriaExtraacademica,
} from '../types/school';
import { TemplateDocument } from '../types/template';
import {
  DEFAULT_ADMIN_USERNAME,
  normalizeAdminUsername,
  normalizeTeacherUsername,
  parseGradosField,
} from '../utils/teacherAccounts';

export const INDICADORES_BANCO_DOC_ID = 'sys_indicadores_banco';
export const INDICADORES_ORDEN_DOC_ID = 'sys_indicadores_orden';
export const EXTRA_PROFESORES_DOC_ID = 'sys_extraacademica_profesores';
export const EXTRA_INDICADORES_DOC_ID = 'sys_extraacademica_indicadores';
export const EXTRA_EVALUACIONES_DOC_ID = 'sys_extraacademica_evaluaciones';
export const SUPERVISORES_DOC_ID = 'sys_supervisores';
export const ADMINISTRADORES_DOC_ID = 'sys_administradores';
export const AUDITORIA_DOC_ID = 'sys_auditoria_actualizaciones';
export const PERIODOS_LAPSOS_DOC_ID = 'sys_periodos_lapsos';
export const HISTORIAL_PERIODOS_DOC_ID = 'sys_historial_periodos';
const LOCAL_SCHOOL_STATE_KEY = 'pliego_fpdf_school_state_v1';
const LOCAL_SUPABASE_CONFIG_KEY = 'pliego_fpdf_supabase_config_v1';

export function getEnvSupabaseConfig(): SupabaseConnectionConfig {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
  const envAnonKey =
    (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';
  if (envUrl && envAnonKey) {
    return { url: envUrl, anonKey: envAnonKey };
  }
  try {
    const raw = localStorage.getItem(LOCAL_SUPABASE_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SupabaseConnectionConfig>;
      if (parsed.url?.trim() && parsed.anonKey?.trim()) {
        return {
          url: parsed.url.trim(),
          anonKey: parsed.anonKey.trim(),
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return { url: envUrl, anonKey: envAnonKey };
}

export function saveStoredSupabaseConfig(config: SupabaseConnectionConfig): void {
  try {
    if (config.url.trim() && config.anonKey.trim()) {
      localStorage.setItem(
        LOCAL_SUPABASE_CONFIG_KEY,
        JSON.stringify({
          url: config.url.trim(),
          anonKey: config.anonKey.trim(),
        })
      );
    } else {
      localStorage.removeItem(LOCAL_SUPABASE_CONFIG_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function isSupabaseConfigured(config: SupabaseConnectionConfig): boolean {
  return Boolean(config.url.trim() && config.anonKey.trim());
}

export function createSupabaseClientInstance(
  config: SupabaseConnectionConfig
): SupabaseClient | null {
  if (!isSupabaseConfigured(config)) return null;
  try {
    const parsedUrl = new URL(config.url.trim());
    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
      return null;
    }
    return createClient(config.url.trim(), config.anonKey.trim(), {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  } catch {
    return null;
  }
}

export function loadLocalSchoolState(): SchoolDatabaseState | null {
  try {
    const raw = localStorage.getItem(LOCAL_SCHOOL_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SchoolDatabaseState;
    if (
      parsed &&
      parsed.configuracionPlantel &&
      Array.isArray(parsed.maestras) &&
      Array.isArray(parsed.estudiantes) &&
      Array.isArray(parsed.boletas)
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveLocalSchoolState(state: SchoolDatabaseState): void {
  try {
    localStorage.setItem(LOCAL_SCHOOL_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export async function testSupabaseConnection(
  config: SupabaseConnectionConfig
): Promise<{ ok: boolean; message: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client) {
    return {
      ok: false,
      message: 'Ingresa una URL de proyecto válida y su clave pública Anon.',
    };
  }
  const { error } = await client
    .from('configuracion_plantel')
    .select('id')
    .limit(1);

  if (error) {
    return {
      ok: false,
      message: `Error al consultar Supabase: ${error.message}`,
    };
  }
  return {
    ok: true,
    message: 'Conexión verificada correctamente con las tablas de Supabase.',
  };
}

async function fetchAllRows<T = Record<string, unknown>>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
): Promise<{ data: T[]; error: string | null }> {
  const pageSize = 1000;
  const all: T[] = [];
  let from = 0;
  while (true) {
    const { data, error } = await fetchPage(from, from + pageSize - 1);
    if (error) {
      return { data: [], error: error.message };
    }
    const batch = data ?? [];
    all.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }
  return { data: all, error: null };
}

export interface SupabasePlantillaItem {
  id: string;
  nombre: string;
  esActiva: boolean;
  updatedAt: string;
  documento: TemplateDocument;
}

function parsePlantillaDoc(rawDoc: unknown): TemplateDocument | null {
  try {
    const parsed =
      typeof rawDoc === 'string'
        ? (JSON.parse(rawDoc) as TemplateDocument)
        : (rawDoc as TemplateDocument);
    if (parsed && parsed.page && Array.isArray(parsed.elements)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchSchoolStateFromSupabase(
  config: SupabaseConnectionConfig,
  fallbackTemplate: TemplateDocument
): Promise<{
  ok: boolean;
  state?: SchoolDatabaseState;
  remotePlantillas?: SupabasePlantillaItem[];
  recoveredLegalTemplate?: boolean;
  error?: string;
}> {
  const client = createSupabaseClientInstance(config);
  if (!client) {
    return { ok: false, error: 'Credenciales de Supabase no configuradas.' };
  }

  try {
  const [
    cfgRes,
    maestrasRes,
    estRes,
    bolRes,
    tplRes,
    bancoRes,
    instRes,
    extraProfRes,
    extraIndRes,
    extraEvalRes,
    ordenRes,
    supervisoresRes,
    administradoresRes,
    auditoriaRes,
    periodosTableRes,
    periodosSysRes,
    historialTableRes,
    historialSysRes,
  ] = await Promise.all([
    client.from('configuracion_plantel').select('*').eq('id', 'plantel_principal').maybeSingle(),
    fetchAllRows((from, to) =>
      client
        .from('maestras')
        .select('*')
        .order('grado', { ascending: true })
        .range(from, to)
    ),
    fetchAllRows((from, to) =>
      client
        .from('estudiantes')
        .select('*')
        .order('created_at', { ascending: true })
        .range(from, to)
    ),
    fetchAllRows((from, to) =>
      client.from('boletas_indicadores').select('*').range(from, to)
    ),
    client
      .from('plantillas_fpdf')
      .select('*')
      .not('id', 'like', 'sys_%')
      .order('updated_at', { ascending: false })
      .limit(40),
    client
      .from('plantillas_fpdf')
      .select('documento')
      .eq('id', INDICADORES_BANCO_DOC_ID)
      .maybeSingle(),
    fetchAllRows((from, to) =>
      client
        .from('instrumentos_evaluacion')
        .select('*')
        .order('grado', { ascending: true })
        .order('updated_at', { ascending: false })
        .range(from, to)
    ),
    client
      .from('plantillas_fpdf')
      .select('documento')
      .eq('id', EXTRA_PROFESORES_DOC_ID)
      .maybeSingle(),
    client
      .from('plantillas_fpdf')
      .select('documento')
      .eq('id', EXTRA_INDICADORES_DOC_ID)
      .maybeSingle(),
    client
      .from('plantillas_fpdf')
      .select('documento')
      .eq('id', EXTRA_EVALUACIONES_DOC_ID)
      .maybeSingle(),
    client
      .from('plantillas_fpdf')
      .select('documento')
      .eq('id', INDICADORES_ORDEN_DOC_ID)
      .maybeSingle(),
    client
      .from('plantillas_fpdf')
      .select('documento')
      .eq('id', SUPERVISORES_DOC_ID)
      .maybeSingle(),
    client
      .from('plantillas_fpdf')
      .select('documento')
      .eq('id', ADMINISTRADORES_DOC_ID)
      .maybeSingle(),
    client
      .from('plantillas_fpdf')
      .select('documento')
      .eq('id', AUDITORIA_DOC_ID)
      .maybeSingle(),
    client
      .from('periodos_lapsos')
      .select('*')
      .eq('id', 'control_actual')
      .maybeSingle(),
    client
      .from('plantillas_fpdf')
      .select('documento')
      .eq('id', PERIODOS_LAPSOS_DOC_ID)
      .maybeSingle(),
    client
      .from('historial_periodos')
      .select('*')
      .order('creado_at', { ascending: false }),
    client
      .from('plantillas_fpdf')
      .select('documento')
      .eq('id', HISTORIAL_PERIODOS_DOC_ID)
      .maybeSingle(),
  ]);

  const firstError =
    cfgRes.error?.message ||
    maestrasRes.error ||
    estRes.error ||
    bolRes.error ||
    tplRes.error?.message;
  if (firstError) {
    return { ok: false, error: firstError };
  }

  if (
    !cfgRes.data &&
    maestrasRes.data.length === 0 &&
    estRes.data.length === 0 &&
    (!tplRes.data || tplRes.data.length === 0) &&
    !bancoRes.data &&
    instRes.data.length === 0 &&
    !extraProfRes.data &&
    !extraIndRes.data &&
    !extraEvalRes.data &&
    !ordenRes.data &&
    !supervisoresRes.data &&
    !administradoresRes.data
  ) {
    return {
      ok: false,
      error: 'Las tablas están creadas pero vacías. Usa "Sincronizar datos actuales en Supabase".',
    };
  }

  const configuracionPlantel: ConfiguracionPlantel = cfgRes.data
    ? {
        id: String(cfgRes.data.id),
        nombrePlantel: String(cfgRes.data.nombre_plantel ?? ''),
        codigoPlantel: String(cfgRes.data.codigo_plantel ?? 'PD-00130705'),
        nombreDirectora: String(cfgRes.data.nombre_directora ?? ''),
        cargoDirectora: String(cfgRes.data.cargo_directora ?? 'Directora'),
        anioEscolar: String(cfgRes.data.anio_escolar ?? ''),
        usuarioAdmin:
          normalizeAdminUsername(String(cfgRes.data.usuario_admin ?? '')) ||
          DEFAULT_ADMIN_USERNAME,
        updatedAt: String(cfgRes.data.updated_at ?? new Date().toISOString()),
      }
    : {
        id: 'plantel_principal',
        nombrePlantel: 'U. E. P. ADVENTISTA VENEZUELA',
        codigoPlantel: 'PD-00130705',
        nombreDirectora: 'Prof. Lcda. Lucibell Medina',
        cargoDirectora: 'Directora',
        anioEscolar: '1er LAPSO, AÑO ESCOLAR 2025-2026',
        usuarioAdmin: DEFAULT_ADMIN_USERNAME,
        updatedAt: new Date().toISOString(),
      };

  const maestras: Maestra[] = (maestrasRes.data ?? [])
    .map((row) => {
      const grado = row.grado as GradoEscolar;
      return {
        id: String(row.id),
        nombre: String(row.nombre ?? ''),
        grado,
        grados: parseGradosField(row.grados, grado),
        usuario: normalizeTeacherUsername(String(row.usuario ?? '')),
        activa: row.activa === undefined || row.activa === null ? true : Boolean(row.activa),
        createdAt: String(row.created_at ?? new Date().toISOString()),
      };
    })
    .sort(compareMaestrasByGrado);

  const estudiantes: Estudiante[] = (estRes.data ?? [])
    .filter((row) => Boolean(row && row.id))
    .map((row) => ({
      id: String(row.id),
      grado: (row.grado || '1er Grado') as GradoEscolar,
      tipoCedula: (row.tipo_cedula === 'C.I.' ? 'C.I.' : 'C.E.') as Estudiante['tipoCedula'],
      cedulaEscolar: String(row.cedula_escolar ?? ''),
      seccion: String(row.seccion ?? 'A'),
      sexo: (row.sexo === 'M' || row.sexo === 'F' ? row.sexo : '') as Estudiante['sexo'],
      edad: typeof row.edad === 'number' ? row.edad : undefined,
      nombres: String(row.nombres ?? ''),
      apellidos: String(row.apellidos ?? ''),
      lugarNacimiento: String(row.lugar_nacimiento ?? ''),
      fechaNacimiento: String(row.fecha_nacimiento ?? ''),
      representante: String(row.representante ?? ''),
      createdAt: String(row.created_at ?? new Date().toISOString()),
    }))
    .sort(compareEstudiantesByGradoAndName);

  const boletas: BoletaInforme[] = (bolRes.data ?? [])
    .filter((row) => Boolean(row && row.id))
    .map((row) => {
    let parsedIndicadores: IndicadorEvaluado[] = [];
    if (Array.isArray(row.indicadores)) {
      parsedIndicadores = row.indicadores as IndicadorEvaluado[];
    } else if (typeof row.indicadores === 'string') {
      try {
        const parsed = JSON.parse(row.indicadores);
        if (Array.isArray(parsed)) {
          parsedIndicadores = parsed as IndicadorEvaluado[];
        }
      } catch {
        parsedIndicadores = [];
      }
    }
    return {
      id: String(row.id),
      estudianteId: String(row.estudiante_id ?? ''),
      grado: (row.grado || '1er Grado') as GradoEscolar,
      titulo: String(row.titulo ?? ''),
      docenteNombre: String(row.docente_nombre ?? ''),
      fechaEntrega: String(row.fecha_entrega ?? ''),
      proyectoAprendizaje: String(row.proyecto_aprendizaje ?? ''),
      indicadores: parsedIndicadores,
      recomendaciones: String(row.recomendaciones ?? ''),
      updatedAt: String(row.updated_at ?? new Date().toISOString()),
    };
  });

  const rawPlantillasList = Array.isArray(tplRes.data) ? tplRes.data : [];
  const remotePlantillas: SupabasePlantillaItem[] = rawPlantillasList
    .map((row) => {
      const parsed = parsePlantillaDoc((row as Record<string, unknown>).documento);
      if (!parsed) return null;
      return {
        id: String((row as Record<string, unknown>).id ?? parsed.id ?? ''),
        nombre: String(
          (row as Record<string, unknown>).nombre ?? parsed.name ?? 'Plantilla'
        ),
        esActiva: Boolean((row as Record<string, unknown>).es_activa),
        updatedAt: String(
          (row as Record<string, unknown>).updated_at ?? parsed.updatedAt ?? ''
        ),
        documento: {
          ...parsed,
          id: String((row as Record<string, unknown>).id ?? parsed.id ?? ''),
        },
      };
    })
    .filter((item): item is SupabasePlantillaItem => Boolean(item && item.id));

  let activeItem =
    remotePlantillas.find((r) => r.esActiva) ?? remotePlantillas[0] ?? null;
  let recoveredLegalTemplate = false;

  // Si la plantilla activa quedó apuntando al modelo A4 predeterminado (p.ej. tras restablecer demo),
  // pero existe una plantilla tipo Legal/Oficio personalizada en Supabase, recupérala automáticamente.
  if (
    activeItem &&
    activeItem.id === 'tpl_boleta_pedagogica' &&
    activeItem.documento.page.preset === 'a4'
  ) {
    const savedLegalItem = remotePlantillas.find(
      (r) =>
        r.id !== 'tpl_boleta_pedagogica' &&
        r.documento.page.preset === 'oficio'
    );
    if (savedLegalItem) {
      activeItem = savedLegalItem;
      recoveredLegalTemplate = true;
    }
  }

  const plantillaActiva: TemplateDocument =
    activeItem?.documento ?? fallbackTemplate;

  let parsedBanco: Partial<Record<GradoEscolar, IndicadorBase[]>> | undefined;
  if (!bancoRes.error && bancoRes.data?.documento) {
    try {
      const rawBanco =
        typeof bancoRes.data.documento === 'string'
          ? JSON.parse(bancoRes.data.documento)
          : bancoRes.data.documento;
      if (rawBanco && typeof rawBanco === 'object' && !Array.isArray(rawBanco)) {
        parsedBanco = rawBanco as Partial<Record<GradoEscolar, IndicadorBase[]>>;
      }
    } catch {
      parsedBanco = undefined;
    }
  }

  let parsedExtraProfesores: ProfesorExtraacademica[] | undefined;
  if (!extraProfRes.error && extraProfRes.data?.documento) {
    const rawList = parseJsonField<unknown>(extraProfRes.data.documento, []);
    if (Array.isArray(rawList)) {
      parsedExtraProfesores = rawList
        .map((row) => {
          const obj = (row ?? {}) as Record<string, unknown>;
          const materia = isMateriaExtraacademica(obj.materia)
            ? obj.materia
            : 'Robótica';
          return {
            id: String(obj.id ?? ''),
            nombre: String(obj.nombre ?? ''),
            materia,
            usuario: normalizeTeacherUsername(String(obj.usuario ?? '')),
            activa: obj.activa === undefined ? true : Boolean(obj.activa),
            createdAt: String(obj.createdAt ?? new Date().toISOString()),
          };
        })
        .filter((p) => Boolean(p.id))
        .sort(compareProfesoresExtraacademica);
    }
  }

  let parsedExtraIndicadores: ExtraacademicaIndicadoresBanco | undefined;
  if (!extraIndRes.error && extraIndRes.data?.documento) {
    const rawExtraInd = parseJsonField<unknown>(extraIndRes.data.documento, null);
    if (rawExtraInd && typeof rawExtraInd === 'object' && !Array.isArray(rawExtraInd)) {
      parsedExtraIndicadores = rawExtraInd as ExtraacademicaIndicadoresBanco;
    }
  }

  let parsedExtraEvaluaciones: ExtraacademicaEvaluacionesMap | undefined;
  if (!extraEvalRes.error && extraEvalRes.data?.documento) {
    const rawExtraEval = parseJsonField<unknown>(extraEvalRes.data.documento, null);
    if (rawExtraEval && typeof rawExtraEval === 'object' && !Array.isArray(rawExtraEval)) {
      parsedExtraEvaluaciones = rawExtraEval as ExtraacademicaEvaluacionesMap;
    }
  }

  let parsedIndicadoresOrden: Partial<Record<GradoEscolar, string[]>> | undefined;
  let parsedIndicadoresOrdenEstudiante: Record<string, string[]> | undefined;
  if (!ordenRes.error && ordenRes.data?.documento) {
    const rawOrden = parseJsonField<unknown>(ordenRes.data.documento, null);
    if (rawOrden && typeof rawOrden === 'object' && !Array.isArray(rawOrden)) {
      const obj = rawOrden as Record<string, unknown>;
      if ('porGrado' in obj || 'porEstudiante' in obj) {
        if (obj.porGrado && typeof obj.porGrado === 'object' && !Array.isArray(obj.porGrado)) {
          parsedIndicadoresOrden = obj.porGrado as Partial<Record<GradoEscolar, string[]>>;
        }
        if (
          obj.porEstudiante &&
          typeof obj.porEstudiante === 'object' &&
          !Array.isArray(obj.porEstudiante)
        ) {
          parsedIndicadoresOrdenEstudiante = obj.porEstudiante as Record<string, string[]>;
        }
      } else {
        parsedIndicadoresOrden = obj as Partial<Record<GradoEscolar, string[]>>;
      }
    }
  }

  let parsedSupervisores: Supervisor[] | undefined;
  if (!supervisoresRes.error && supervisoresRes.data?.documento) {
    const rawSupList = parseJsonField<unknown>(supervisoresRes.data.documento, []);
    if (Array.isArray(rawSupList)) {
      parsedSupervisores = rawSupList
        .map((row) => {
          const obj = (row ?? {}) as Record<string, unknown>;
          return {
            id: String(obj.id ?? ''),
            nombre: String(obj.nombre ?? ''),
            usuario: normalizeTeacherUsername(String(obj.usuario ?? '')),
            activa: obj.activa === undefined ? true : Boolean(obj.activa),
            createdAt: String(obj.createdAt ?? new Date().toISOString()),
          };
        })
        .filter((s) => Boolean(s.id))
        .sort(compareSupervisores);
    }
  }

  let parsedAdministradores: Administrador[] | undefined;
  if (!administradoresRes.error && administradoresRes.data?.documento) {
    const rawAdmList = parseJsonField<unknown>(administradoresRes.data.documento, []);
    if (Array.isArray(rawAdmList)) {
      parsedAdministradores = rawAdmList
        .map((row) => {
          const obj = (row ?? {}) as Record<string, unknown>;
          return {
            id: String(obj.id ?? ''),
            nombre: String(obj.nombre ?? ''),
            usuario: normalizeTeacherUsername(String(obj.usuario ?? '')),
            activa: obj.activa === undefined ? true : Boolean(obj.activa),
            createdAt: String(obj.createdAt ?? new Date().toISOString()),
          };
        })
        .filter((a) => Boolean(a.id))
        .sort(compareAdministradores);
    }
  }

  let parsedAuditoria: AuditoriaActualizaciones | undefined;
  if (!auditoriaRes.error && auditoriaRes.data?.documento) {
    const rawAudit = parseJsonField<unknown>(auditoriaRes.data.documento, null);
    if (rawAudit && typeof rawAudit === 'object' && !Array.isArray(rawAudit)) {
      parsedAuditoria = rawAudit as AuditoriaActualizaciones;
    }
  }

  const instrumentosEvaluacion: InstrumentoEvaluacion[] | undefined =
    !instRes.error
      ? (instRes.data ?? []).map(mapRowToInstrumento)
      : isMissingTableError(instRes.error)
        ? undefined
        : undefined;

  let parsedControlLapsos: ControlPeriodosLapsos | undefined;
  if (!periodosTableRes.error && periodosTableRes.data) {
    const row = periodosTableRes.data as Record<string, unknown>;
    const rawEstados = parseJsonField<unknown>(row.estados_lapsos, null);
    const rawLapsosData = parseJsonField<unknown>(row.lapsos_data, null);
    const rawLapso = Number(row.lapso_activo);
    const lapsoActivo: NumeroLapso =
      rawLapso === 2 ? 2 : rawLapso === 3 ? 3 : 1;
    parsedControlLapsos = {
      periodoEscolarActual: String(row.periodo_escolar_actual ?? '2025-2026'),
      lapsoActivo,
      estadosLapsos:
        rawEstados && typeof rawEstados === 'object'
          ? (rawEstados as ControlPeriodosLapsos['estadosLapsos'])
          : createDefaultEstadosLapsos(),
      lapsosData:
        rawLapsosData && typeof rawLapsosData === 'object'
          ? (rawLapsosData as ControlPeriodosLapsos['lapsosData'])
          : {},
    };
  } else if (!periodosSysRes.error && periodosSysRes.data?.documento) {
    const rawCtrl = parseJsonField<unknown>(periodosSysRes.data.documento, null);
    if (rawCtrl && typeof rawCtrl === 'object' && !Array.isArray(rawCtrl)) {
      parsedControlLapsos = rawCtrl as ControlPeriodosLapsos;
    }
  }

  let parsedHistorialPeriodos: HistorialPeriodoEscolar[] | undefined;
  if (!historialTableRes.error && Array.isArray(historialTableRes.data)) {
    parsedHistorialPeriodos = historialTableRes.data
      .map((row) => {
        const snap = parseJsonField<HistorialPeriodoEscolar | null>(
          (row as Record<string, unknown>).snapshot,
          null
        );
        return snap;
      })
      .filter((item): item is HistorialPeriodoEscolar => Boolean(item && item.id));
  } else if (!historialSysRes.error && historialSysRes.data?.documento) {
    const rawHist = parseJsonField<unknown>(historialSysRes.data.documento, []);
    if (Array.isArray(rawHist)) {
      parsedHistorialPeriodos = rawHist as HistorialPeriodoEscolar[];
    }
  }

  return {
    ok: true,
    remotePlantillas,
    recoveredLegalTemplate,
    state: {
      configuracionPlantel,
      maestras,
      profesoresExtraacademica: parsedExtraProfesores,
      supervisores: parsedSupervisores,
      administradores: parsedAdministradores,
      estudiantes,
      boletas,
      plantillaActiva,
      indicadoresBanco: parsedBanco,
      indicadoresOrdenPorGrado: parsedIndicadoresOrden,
      indicadoresOrdenPorEstudiante: parsedIndicadoresOrdenEstudiante,
      extraacademicaIndicadoresBanco: parsedExtraIndicadores,
      extraacademicaEvaluaciones: parsedExtraEvaluaciones,
      instrumentosEvaluacion,
      auditoriaActualizaciones: parsedAuditoria,
      controlPeriodosLapsos: parsedControlLapsos,
      historialPeriodos: parsedHistorialPeriodos,
    },
  };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Error inesperado al consultar Supabase.',
    };
  }
}

export async function fetchMaestrasFromSupabase(
  config: SupabaseConnectionConfig
): Promise<{ ok: boolean; maestras?: Maestra[]; error?: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client) {
    return { ok: false, error: 'Credenciales de Supabase no configuradas.' };
  }
  const res = await client
    .from('maestras')
    .select('*')
    .order('grado', { ascending: true });
  if (res.error) {
    return { ok: false, error: res.error.message };
  }
  const maestras: Maestra[] = (res.data ?? [])
    .map((row) => {
      const grado = row.grado as GradoEscolar;
      return {
        id: String(row.id),
        nombre: String(row.nombre ?? ''),
        grado,
        grados: parseGradosField(row.grados, grado),
        usuario: normalizeTeacherUsername(String(row.usuario ?? '')),
        activa:
          row.activa === undefined || row.activa === null
            ? true
            : Boolean(row.activa),
        createdAt: String(row.created_at ?? new Date().toISOString()),
      };
    })
    .sort(compareMaestrasByGrado);
  return { ok: true, maestras };
}

export async function fetchProfesoresExtraacademicaFromSupabase(
  config: SupabaseConnectionConfig
): Promise<{
  ok: boolean;
  profesores?: ProfesorExtraacademica[];
  error?: string;
}> {
  const client = createSupabaseClientInstance(config);
  if (!client) {
    return { ok: false, error: 'Credenciales de Supabase no configuradas.' };
  }
  const res = await client
    .from('plantillas_fpdf')
    .select('documento')
    .eq('id', EXTRA_PROFESORES_DOC_ID)
    .maybeSingle();
  if (res.error) {
    return { ok: false, error: res.error.message };
  }
  if (!res.data?.documento) {
    return { ok: true, profesores: [] };
  }
  const rawList = parseJsonField<unknown>(res.data.documento, []);
  if (!Array.isArray(rawList)) {
    return { ok: true, profesores: [] };
  }
  const profesores: ProfesorExtraacademica[] = rawList
    .map((row) => {
      const obj = (row ?? {}) as Record<string, unknown>;
      const materia = isMateriaExtraacademica(obj.materia)
        ? obj.materia
        : 'Robótica';
      return {
        id: String(obj.id ?? ''),
        nombre: String(obj.nombre ?? ''),
        materia,
        usuario: normalizeTeacherUsername(String(obj.usuario ?? '')),
        activa: obj.activa === undefined ? true : Boolean(obj.activa),
        createdAt: String(obj.createdAt ?? new Date().toISOString()),
      };
    })
    .filter((p) => Boolean(p.id))
    .sort(compareProfesoresExtraacademica);
  return { ok: true, profesores };
}

export async function fetchSupervisoresFromSupabase(
  config: SupabaseConnectionConfig
): Promise<{
  ok: boolean;
  supervisores?: Supervisor[];
  error?: string;
}> {
  const client = createSupabaseClientInstance(config);
  if (!client) {
    return { ok: false, error: 'Credenciales de Supabase no configuradas.' };
  }
  const res = await client
    .from('plantillas_fpdf')
    .select('documento')
    .eq('id', SUPERVISORES_DOC_ID)
    .maybeSingle();
  if (res.error) {
    return { ok: false, error: res.error.message };
  }
  if (!res.data?.documento) {
    return { ok: true, supervisores: [] };
  }
  const rawList = parseJsonField<unknown>(res.data.documento, []);
  if (!Array.isArray(rawList)) {
    return { ok: true, supervisores: [] };
  }
  const supervisores: Supervisor[] = rawList
    .map((row) => {
      const obj = (row ?? {}) as Record<string, unknown>;
      return {
        id: String(obj.id ?? ''),
        nombre: String(obj.nombre ?? ''),
        usuario: normalizeTeacherUsername(String(obj.usuario ?? '')),
        activa: obj.activa === undefined ? true : Boolean(obj.activa),
        createdAt: String(obj.createdAt ?? new Date().toISOString()),
      };
    })
    .filter((s) => Boolean(s.id))
    .sort(compareSupervisores);
  return { ok: true, supervisores };
}

export async function fetchAdministradoresFromSupabase(
  config: SupabaseConnectionConfig
): Promise<{
  ok: boolean;
  administradores?: Administrador[];
  error?: string;
}> {
  const client = createSupabaseClientInstance(config);
  if (!client) {
    return { ok: false, error: 'Credenciales de Supabase no configuradas.' };
  }
  const res = await client
    .from('plantillas_fpdf')
    .select('documento')
    .eq('id', ADMINISTRADORES_DOC_ID)
    .maybeSingle();
  if (res.error) {
    return { ok: false, error: res.error.message };
  }
  if (!res.data?.documento) {
    return { ok: true, administradores: [] };
  }
  const rawList = parseJsonField<unknown>(res.data.documento, []);
  if (!Array.isArray(rawList)) {
    return { ok: true, administradores: [] };
  }
  const administradores: Administrador[] = rawList
    .map((row) => {
      const obj = (row ?? {}) as Record<string, unknown>;
      return {
        id: String(obj.id ?? ''),
        nombre: String(obj.nombre ?? ''),
        usuario: normalizeTeacherUsername(String(obj.usuario ?? '')),
        activa: obj.activa === undefined ? true : Boolean(obj.activa),
        createdAt: String(obj.createdAt ?? new Date().toISOString()),
      };
    })
    .filter((a) => Boolean(a.id))
    .sort(compareAdministradores);
  return { ok: true, administradores };
}

function isMissingColumnError(msg?: string): boolean {
  if (!msg) return false;
  return (
    msg.includes('column') ||
    msg.includes('schema cache') ||
    msg.includes('PGRST204')
  );
}

export function isMissingTableError(msg?: string): boolean {
  if (!msg) return false;
  const lower = msg.toLowerCase();
  return (
    lower.includes('42p01') ||
    lower.includes('pgrst205') ||
    lower.includes('does not exist') ||
    lower.includes('could not find the table') ||
    lower.includes('relation')
  );
}

function parseJsonField<T>(val: unknown, fallback: T): T {
  if (typeof val === 'string') {
    try {
      return JSON.parse(val) as T;
    } catch {
      return fallback;
    }
  }
  return (val as T) ?? fallback;
}

function mapRowToInstrumento(row: Record<string, unknown>): InstrumentoEvaluacion {
  const parsedEscalasRaw = parseJsonField<unknown>(row.escalas, []);
  const rawEscalas = Array.isArray(parsedEscalasRaw) ? parsedEscalasRaw : [];
  const escalas: EscalaEstimacionColumna[] = rawEscalas
    .map((item, idx) => {
      const obj = (item ?? {}) as Record<string, unknown>;
      return {
        id: String(obj.id ?? `esc_${idx + 1}`),
        codigo: String(obj.codigo ?? ''),
        etiqueta: String(obj.etiqueta ?? ''),
      };
    })
    .filter((e) => e.etiqueta.trim() !== '' || e.codigo.trim() !== '');

  const parsedCriteriosRaw = parseJsonField<unknown>(row.criterios, []);
  const rawCriterios = Array.isArray(parsedCriteriosRaw) ? parsedCriteriosRaw : [];
  const criterios: CriterioInstrumento[] = rawCriterios.map((item, idx) => {
    const obj = (item ?? {}) as Record<string, unknown>;
    return {
      id: String(obj.id ?? `crit_${idx + 1}`),
      aspecto: String(obj.aspecto ?? ''),
      descripcion: String(obj.descripcion ?? ''),
    };
  });

  const parsedEvalRaw = parseJsonField<unknown>(row.evaluaciones, {});
  const rawEval =
    parsedEvalRaw &&
    typeof parsedEvalRaw === 'object' &&
    !Array.isArray(parsedEvalRaw)
      ? (parsedEvalRaw as Record<string, Record<string, string>>)
      : {};

  return {
    id: String(row.id),
    grado: row.grado as GradoEscolar,
    titulo: String(row.titulo ?? ''),
    tipo: String(row.tipo ?? 'Escala de Estimación') as TipoInstrumentoEvaluacion,
    areaAprendizaje: String(row.area_aprendizaje ?? ''),
    proyectoAprendizaje: String(row.proyecto_aprendizaje ?? ''),
    lapso: String(row.lapso ?? ''),
    fechaAplicacion: String(row.fecha_aplicacion ?? ''),
    escalas,
    criterios,
    observaciones: String(row.observaciones ?? ''),
    evaluaciones: rawEval,
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function sanitizeEstudiantePayloads(estudiantes: Estudiante[]) {
  const basePayload = estudiantes.map((e) => ({
    id: e.id,
    grado: e.grado,
    nombres: e.nombres.trim() || 'Sin nombre',
    apellidos: e.apellidos.trim() || 'Sin apellido',
    lugar_nacimiento: e.lugarNacimiento ?? '',
    fecha_nacimiento: e.fechaNacimiento ?? '',
    representante: e.representante ?? '',
    created_at: e.createdAt,
  }));

  const legacyPayload = estudiantes.map((e, i) => ({
    ...basePayload[i],
    cedula_escolar: e.cedulaEscolar ?? '',
    seccion: e.seccion ?? 'A',
  }));

  const fullPayload = estudiantes.map((e, i) => {
    const cleanEdad =
      typeof e.edad === 'number' && Number.isFinite(e.edad)
        ? Math.trunc(e.edad)
        : null;
    return {
      ...legacyPayload[i],
      tipo_cedula: e.tipoCedula ?? 'C.E.',
      sexo: e.sexo ?? '',
      edad: cleanEdad,
    };
  });

  return { basePayload, legacyPayload, fullPayload };
}

function sanitizeBoletasPayload(boletas: BoletaInforme[]) {
  const now = new Date().toISOString();
  return boletas.map((b) => ({
    id: b.id,
    estudiante_id: b.estudianteId,
    grado: b.grado,
    titulo: b.titulo ?? '',
    docente_nombre: b.docenteNombre ?? '',
    fecha_entrega: b.fechaEntrega ?? '',
    proyecto_aprendizaje: b.proyectoAprendizaje ?? '',
    indicadores: Array.isArray(b.indicadores) ? b.indicadores : [],
    recomendaciones: b.recomendaciones ?? '',
    updated_at: now,
  }));
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export interface BatchPersistProgress {
  phase: 'preparando' | 'plantel' | 'maestras' | 'estudiantes' | 'boletas' | 'verificando';
  label: string;
  current: number;
  total: number;
  percent: number;
}

export async function pushEstudiantesBatch(
  config: SupabaseConnectionConfig,
  estudiantes: Estudiante[],
  onChunkDone?: (processed: number, total: number) => void
): Promise<{ ok: boolean; error?: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client || estudiantes.length === 0) return { ok: true };

  const chunks = chunkArray(estudiantes, 25);
  let processed = 0;

  for (const chunk of chunks) {
    const { basePayload, legacyPayload, fullPayload } =
      sanitizeEstudiantePayloads(chunk);

    let res = await client.from('estudiantes').upsert(fullPayload);
    if (res.error && isMissingColumnError(res.error.message)) {
      res = await client.from('estudiantes').upsert(legacyPayload);
    }
    if (res.error && isMissingColumnError(res.error.message)) {
      res = await client.from('estudiantes').upsert(basePayload);
    }
    if (res.error) {
      return {
        ok: false,
        error: `Error al insertar estudiantes: ${res.error.message}`,
      };
    }

    processed += chunk.length;
    onChunkDone?.(processed, estudiantes.length);
  }

  return { ok: true };
}

export async function pushBoletasBatch(
  config: SupabaseConnectionConfig,
  boletas: BoletaInforme[],
  onChunkDone?: (processed: number, total: number) => void,
  estudiantesForFk?: Estudiante[]
): Promise<{ ok: boolean; error?: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client || boletas.length === 0) return { ok: true };

  const studentById = new Map<string, Estudiante>();
  if (estudiantesForFk) {
    for (const est of estudiantesForFk) {
      studentById.set(est.id, est);
    }
  }

  const chunks = chunkArray(boletas, 25);
  let processed = 0;

  for (const chunk of chunks) {
    const payload = sanitizeBoletasPayload(chunk);
    let res = await client
      .from('boletas_indicadores')
      .upsert(payload, { onConflict: 'estudiante_id' });

    if (res.error && res.error.message.includes('constraint') && !res.error.message.includes('foreign key')) {
      res = await client.from('boletas_indicadores').upsert(payload);
    }

    if (
      res.error &&
      (res.error.message.toLowerCase().includes('foreign key') ||
        res.error.code === '23503') &&
      studentById.size > 0
    ) {
      const missingParentStudents = chunk
        .map((b) => studentById.get(b.estudianteId))
        .filter((e): e is Estudiante => Boolean(e));
      if (missingParentStudents.length > 0) {
        const parentRes = await pushEstudiantesBatch(config, missingParentStudents);
        if (parentRes.ok) {
          res = await client
            .from('boletas_indicadores')
            .upsert(payload, { onConflict: 'estudiante_id' });
        }
      }
    }

    if (res.error) {
      return {
        ok: false,
        error: `Error al guardar boletas e indicadores: ${res.error.message}`,
      };
    }

    processed += chunk.length;
    onChunkDone?.(processed, boletas.length);
  }

  return { ok: true };
}

export async function persistBatchImportToSupabase(
  config: SupabaseConnectionConfig,
  params: {
    plantel?: ConfiguracionPlantel;
    maestras: Maestra[];
    estudiantes: Estudiante[];
    boletas: BoletaInforme[];
  },
  onProgress?: (progress: BatchPersistProgress) => void
): Promise<{
  ok: boolean;
  verifiedEstudiantesCount?: number;
  error?: string;
}> {
  const client = createSupabaseClientInstance(config);
  if (!client) {
    return { ok: true, verifiedEstudiantesCount: params.estudiantes.length };
  }

  const totalEst = params.estudiantes.length;
  const totalBol = params.boletas.length;
  const totalStepsWeight =
    (params.plantel ? 1 : 0) +
    (params.maestras.length > 0 ? 1 : 0) +
    Math.max(1, totalEst) +
    Math.max(1, totalBol) +
    1;
  let completedWeight = 0;
  const report = (
    phase: BatchPersistProgress['phase'],
    label: string,
    current: number,
    total: number
  ) => {
    const pct = Math.min(
      99,
      Math.max(4, Math.round((completedWeight / totalStepsWeight) * 100))
    );
    onProgress?.({ phase, label, current, total, percent: pct });
  };

  if (params.plantel) {
    report('plantel', 'Actualizando configuración del plantel...', 0, 1);
    const plantelRes = await pushConfiguracionPlantelStrict(config, params.plantel);
    if (!plantelRes.ok) {
      return { ok: false, error: plantelRes.error };
    }
    completedWeight += 1;
  }

  if (params.maestras.length > 0) {
    report(
      'maestras',
      `Registrando maestras y usuarios de acceso (${params.maestras.length})...`,
      0,
      params.maestras.length
    );
    const maestrasRes = await pushMaestrasBatch(config, params.maestras);
    if (!maestrasRes.ok) {
      return { ok: false, error: maestrasRes.error };
    }
    completedWeight += 1;
  }

  if (totalEst > 0) {
    report(
      'estudiantes',
      `Insertando estudiantes en la base de datos (0 de ${totalEst})...`,
      0,
      totalEst
    );
    let lastEstDone = 0;
    const estRes = await pushEstudiantesBatch(
      config,
      params.estudiantes,
      (done, total) => {
        completedWeight += done - lastEstDone;
        lastEstDone = done;
        report(
          'estudiantes',
          `Insertando estudiantes en la base de datos (${done} de ${total})...`,
          done,
          total
        );
      }
    );
    if (!estRes.ok) {
      return { ok: false, error: estRes.error };
    }
  } else {
    completedWeight += 1;
  }

  if (totalBol > 0) {
    report(
      'boletas',
      `Guardando boletas pedagógicas (0 de ${totalBol})...`,
      0,
      totalBol
    );
    let lastBolDone = 0;
    const bolRes = await pushBoletasBatch(
      config,
      params.boletas,
      (done, total) => {
        completedWeight += done - lastBolDone;
        lastBolDone = done;
        report(
          'boletas',
          `Guardando boletas pedagógicas (${done} de ${total})...`,
          done,
          total
        );
      }
    );
    if (!bolRes.ok) {
      return { ok: false, error: bolRes.error };
    }
  } else {
    completedWeight += 1;
  }

  report(
    'verificando',
    `Verificando que los ${totalEst} registro(s) quedaron guardados en la base de datos...`,
    totalEst,
    totalEst
  );

  let verifiedCount = 0;
  if (totalEst > 0) {
    const idChunks = chunkArray(
      params.estudiantes.map((e) => e.id),
      50
    );
    for (const ids of idChunks) {
      const checkRes = await client
        .from('estudiantes')
        .select('id')
        .in('id', ids);
      if (checkRes.error) {
        return {
          ok: false,
          error: `No se pudo verificar la inserción en la base de datos: ${checkRes.error.message}`,
        };
      }
      verifiedCount += checkRes.data?.length ?? 0;
    }

    if (verifiedCount < totalEst) {
      return {
        ok: false,
        verifiedEstudiantesCount: verifiedCount,
        error: `Solo se confirmaron ${verifiedCount} de ${totalEst} estudiantes en Supabase. Verifica las políticas RLS o columnas de la tabla estudiantes.`,
      };
    }
  }

  onProgress?.({
    phase: 'verificando',
    label: `Verificación completa (${verifiedCount} estudiantes confirmados en BD).`,
    current: totalEst,
    total: totalEst,
    percent: 100,
  });

  return { ok: true, verifiedEstudiantesCount: verifiedCount };
}

export async function syncAllStateToSupabase(
  config: SupabaseConnectionConfig,
  state: SchoolDatabaseState
): Promise<{ ok: boolean; message: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client) {
    return { ok: false, message: 'Configura URL y Anon Key de Supabase primero.' };
  }

  const r1 = await pushConfiguracionPlantelStrict(config, state.configuracionPlantel);
  if (!r1.ok) return { ok: false, message: `Error en plantel: ${r1.error}` };

  if (state.maestras.length > 0) {
    const r2 = await pushMaestrasBatch(config, state.maestras);
    if (!r2.ok) return { ok: false, message: `Error en maestras: ${r2.error}` };
  }

  if (state.estudiantes.length > 0) {
    const r3 = await pushEstudiantesBatch(config, state.estudiantes);
    if (!r3.ok) return { ok: false, message: r3.error ?? 'Error en estudiantes' };
  }

  if (state.boletas.length > 0) {
    const r4 = await pushBoletasBatch(config, state.boletas);
    if (!r4.ok) return { ok: false, message: r4.error ?? 'Error en boletas' };
  }

  const plantillaPayload = {
    id: state.plantillaActiva.id || 'tpl_boleta_pedagogica',
    nombre: state.plantillaActiva.name || 'Boleta Pedagógica',
    documento: state.plantillaActiva,
    es_activa: true,
    updated_at: new Date().toISOString(),
  };
  await client
    .from('plantillas_fpdf')
    .update({ es_activa: false })
    .neq('id', plantillaPayload.id)
    .not('id', 'like', 'sys_%');
  const r5 = await client.from('plantillas_fpdf').upsert(plantillaPayload);
  if (r5.error) return { ok: false, message: `Error en plantilla: ${r5.error.message}` };

  if (state.indicadoresBanco) {
    const rBanco = await pushIndicadoresBancoToSupabase(
      config,
      state.indicadoresBanco
    );
    if (!rBanco.ok) {
      return {
        ok: false,
        message: `Error en banco de indicadores: ${rBanco.error}`,
      };
    }
  }

  if (state.profesoresExtraacademica) {
    const rExtraProf = await pushProfesoresExtraacademicaToSupabase(
      config,
      state.profesoresExtraacademica
    );
    if (!rExtraProf.ok) {
      return {
        ok: false,
        message: `Error en profesores de extraacadémicas: ${rExtraProf.error}`,
      };
    }
  }

  if (state.supervisores) {
    const rSup = await pushSupervisoresToSupabase(config, state.supervisores);
    if (!rSup.ok) {
      return {
        ok: false,
        message: `Error en supervisores: ${rSup.error}`,
      };
    }
  }

  if (state.administradores) {
    const rAdm = await pushAdministradoresToSupabase(config, state.administradores);
    if (!rAdm.ok) {
      return {
        ok: false,
        message: `Error en administradores: ${rAdm.error}`,
      };
    }
  }

  if (state.extraacademicaIndicadoresBanco) {
    const rExtraInd = await pushExtraacademicaIndicadoresToSupabase(
      config,
      state.extraacademicaIndicadoresBanco
    );
    if (!rExtraInd.ok) {
      return {
        ok: false,
        message: `Error en indicadores de extraacadémicas: ${rExtraInd.error}`,
      };
    }
  }

  if (state.extraacademicaEvaluaciones) {
    const rExtraEval = await pushExtraacademicaEvaluacionesToSupabase(
      config,
      state.extraacademicaEvaluaciones
    );
    if (!rExtraEval.ok) {
      return {
        ok: false,
        message: `Error en evaluaciones de extraacadémicas: ${rExtraEval.error}`,
      };
    }
  }

  if (state.indicadoresOrdenPorGrado || state.indicadoresOrdenPorEstudiante) {
    const rOrden = await pushIndicadoresOrdenToSupabase(
      config,
      state.indicadoresOrdenPorGrado ?? {},
      state.indicadoresOrdenPorEstudiante ?? {}
    );
    if (!rOrden.ok) {
      return {
        ok: false,
        message: `Error en orden de indicadores: ${rOrden.error}`,
      };
    }
  }

  if (state.auditoriaActualizaciones) {
    const rAudit = await pushAuditoriaActualizacionesToSupabase(
      config,
      state.auditoriaActualizaciones
    );
    if (!rAudit.ok) {
      return {
        ok: false,
        message: `Error en registro de auditoría: ${rAudit.error}`,
      };
    }
  }

  const instrumentosCount = state.instrumentosEvaluacion?.length ?? 0;
  if (instrumentosCount > 0 && state.instrumentosEvaluacion) {
    const r6 = await pushInstrumentosBatch(config, state.instrumentosEvaluacion);
    if (!r6.ok) {
      return {
        ok: false,
        message: r6.missingTable
          ? 'Falta crear la tabla "instrumentos_evaluacion" en Supabase para guardar los instrumentos.'
          : `Error en instrumentos: ${r6.error}`,
      };
    }
  }

  if (state.controlPeriodosLapsos) {
    const rLapsos = await pushControlPeriodosLapsosToSupabase(
      config,
      state.controlPeriodosLapsos
    );
    if (!rLapsos.ok) {
      return {
        ok: false,
        message: `Error en control de lapsos: ${rLapsos.error}`,
      };
    }
  }

  if (state.historialPeriodos && state.historialPeriodos.length > 0) {
    const rHist = await pushHistorialPeriodosToSupabase(
      config,
      state.historialPeriodos
    );
    if (!rHist.ok) {
      return {
        ok: false,
        message: `Error en historial de períodos: ${rHist.error}`,
      };
    }
  }

  return {
    ok: true,
    message: `Sincronización verificada: ${state.estudiantes.length} estudiantes, ${state.boletas.length} boletas, ${state.maestras.length} maestras${instrumentosCount > 0 ? ` y ${instrumentosCount} instrumentos` : ''} guardados en Supabase.`,
  };
}

export async function pushConfiguracionPlantelStrict(
  config: SupabaseConnectionConfig,
  plantel: ConfiguracionPlantel
): Promise<{ ok: boolean; missingAdminUserColumn?: boolean; error?: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client) return { ok: true };
  const resolvedAdminUser =
    normalizeAdminUsername(plantel.usuarioAdmin ?? '') || DEFAULT_ADMIN_USERNAME;
  const basePayload = {
    id: plantel.id || 'plantel_principal',
    nombre_plantel: plantel.nombrePlantel,
    nombre_directora: plantel.nombreDirectora,
    cargo_directora: plantel.cargoDirectora,
    anio_escolar: plantel.anioEscolar,
    updated_at: new Date().toISOString(),
  };
  let missingAdminUserColumn = false;
  let res = await client.from('configuracion_plantel').upsert({
    ...basePayload,
    codigo_plantel: plantel.codigoPlantel ?? 'PD-00130705',
    usuario_admin: resolvedAdminUser,
  });
  if (res.error && isMissingColumnError(res.error.message)) {
    const colCheck = await client
      .from('configuracion_plantel')
      .select('usuario_admin')
      .limit(1);
    if (colCheck.error && isMissingColumnError(colCheck.error.message)) {
      missingAdminUserColumn = true;
    }
    res = await client.from('configuracion_plantel').upsert({
      ...basePayload,
      codigo_plantel: plantel.codigoPlantel ?? 'PD-00130705',
    });
    if (res.error && isMissingColumnError(res.error.message)) {
      res = await client.from('configuracion_plantel').upsert(basePayload);
    }
  }
  if (res.error) {
    return { ok: false, missingAdminUserColumn, error: res.error.message };
  }
  return { ok: true, missingAdminUserColumn };
}

export async function pushConfiguracionPlantel(
  config: SupabaseConnectionConfig,
  plantel: ConfiguracionPlantel
): Promise<void> {
  await pushConfiguracionPlantelStrict(config, plantel);
}

export async function fetchAdminUsuarioFromSupabase(
  config: SupabaseConnectionConfig
): Promise<{
  ok: boolean;
  usuarioAdmin: string;
  rowExists: boolean;
  missingColumn?: boolean;
  error?: string;
}> {
  const client = createSupabaseClientInstance(config);
  if (!client) {
    return {
      ok: false,
      usuarioAdmin: DEFAULT_ADMIN_USERNAME,
      rowExists: false,
      error: 'Credenciales de Supabase no configuradas.',
    };
  }

  const res = await client
    .from('configuracion_plantel')
    .select('id, usuario_admin')
    .eq('id', 'plantel_principal')
    .maybeSingle();

  if (res.error) {
    if (isMissingColumnError(res.error.message)) {
      const fallbackRes = await client
        .from('configuracion_plantel')
        .select('id')
        .eq('id', 'plantel_principal')
        .maybeSingle();
      return {
        ok: true,
        usuarioAdmin: DEFAULT_ADMIN_USERNAME,
        rowExists: Boolean(fallbackRes.data),
        missingColumn: true,
      };
    }
    return {
      ok: false,
      usuarioAdmin: DEFAULT_ADMIN_USERNAME,
      rowExists: false,
      error: res.error.message,
    };
  }

  if (!res.data) {
    return {
      ok: true,
      usuarioAdmin: DEFAULT_ADMIN_USERNAME,
      rowExists: false,
    };
  }

  const resolved =
    normalizeAdminUsername(String(res.data.usuario_admin ?? '')) ||
    DEFAULT_ADMIN_USERNAME;
  return {
    ok: true,
    usuarioAdmin: resolved,
    rowExists: true,
  };
}

export async function verifyAdminUsernameInSupabase(
  config: SupabaseConnectionConfig,
  expectedUsuario?: string
): Promise<{
  ok: boolean;
  existsInDb: boolean;
  dbUsuarioAdmin?: string;
  matchesExpected: boolean;
  missingColumn?: boolean;
  error?: string;
}> {
  const client = createSupabaseClientInstance(config);
  if (!client) {
    return {
      ok: false,
      existsInDb: false,
      matchesExpected: false,
      error: 'Supabase no está configurado en esta sesión.',
    };
  }

  const res = await client
    .from('configuracion_plantel')
    .select('id, usuario_admin')
    .eq('id', 'plantel_principal')
    .maybeSingle();

  if (res.error) {
    if (isMissingColumnError(res.error.message)) {
      return {
        ok: false,
        existsInDb: false,
        matchesExpected: false,
        missingColumn: true,
        error:
          'La columna usuario_admin aún no existe en la tabla configuracion_plantel de Supabase.',
      };
    }
    return {
      ok: false,
      existsInDb: false,
      matchesExpected: false,
      error: res.error.message,
    };
  }

  if (!res.data) {
    return {
      ok: false,
      existsInDb: false,
      matchesExpected: false,
      error:
        'No existe el registro "plantel_principal" en la tabla configuracion_plantel de Supabase.',
    };
  }

  const dbUsuarioAdmin =
    normalizeAdminUsername(String(res.data.usuario_admin ?? '')) ||
    DEFAULT_ADMIN_USERNAME;
  const expectedNorm = expectedUsuario
    ? normalizeAdminUsername(expectedUsuario) || DEFAULT_ADMIN_USERNAME
    : dbUsuarioAdmin;
  const matchesExpected = dbUsuarioAdmin === expectedNorm;

  return {
    ok: matchesExpected,
    existsInDb: true,
    dbUsuarioAdmin,
    matchesExpected,
    error: matchesExpected
      ? undefined
      : `En Supabase figura "${dbUsuarioAdmin}", pero localmente tienes "${expectedNorm}".`,
  };
}

export async function pushMaestra(
  config: SupabaseConnectionConfig,
  maestra: Maestra
): Promise<{ ok: boolean; error?: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client) return { ok: true };
  const normalizedUsuario = normalizeTeacherUsername(maestra.usuario);
  if (!normalizedUsuario) {
    return {
      ok: false,
      error: `La maestra "${maestra.nombre}" no tiene un usuario válido asignado.`,
    };
  }
  const basePayload = {
    id: maestra.id,
    nombre: maestra.nombre.trim(),
    grado: maestra.grado,
    usuario: normalizedUsuario,
    activa: maestra.activa,
    created_at: maestra.createdAt,
  };
  let res = await client.from('maestras').upsert({
    ...basePayload,
    grados: maestra.grados ?? null,
  });
  if (res.error && isMissingColumnError(res.error.message)) {
    res = await client.from('maestras').upsert(basePayload);
  }
  if (res.error) {
    return { ok: false, error: res.error.message };
  }
  return { ok: true };
}

export async function pushMaestrasBatch(
  config: SupabaseConnectionConfig,
  maestras: Maestra[]
): Promise<{ ok: boolean; error?: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client || maestras.length === 0) return { ok: true };

  // Evita conflictos de UNIQUE(usuario) si ya existía otro registro remoto con el mismo usuario y distinto id
  const existingRes = await client.from('maestras').select('id, usuario');
  const incomingIds = new Set(maestras.map((m) => m.id));
  const incomingUsers = new Set(
    maestras.map((m) => normalizeTeacherUsername(m.usuario)).filter(Boolean)
  );
  if (!existingRes.error && existingRes.data) {
    const staleIds = existingRes.data
      .filter((row) => {
        const rowUser = normalizeTeacherUsername(String(row.usuario ?? ''));
        return (
          rowUser &&
          incomingUsers.has(rowUser) &&
          !incomingIds.has(String(row.id))
        );
      })
      .map((row) => String(row.id));
    if (staleIds.length > 0) {
      await client.from('maestras').delete().in('id', staleIds);
    }
  }

  const basePayload = maestras.map((m) => ({
    id: m.id,
    nombre: m.nombre.trim() || `Docente de ${m.grado}`,
    grado: m.grado,
    usuario: normalizeTeacherUsername(m.usuario),
    activa: m.activa,
    created_at: m.createdAt,
  }));
  const fullPayload = maestras.map((m, i) => ({
    ...basePayload[i],
    grados: m.grados ?? null,
  }));

  let res = await client.from('maestras').upsert(fullPayload);
  if (res.error && isMissingColumnError(res.error.message)) {
    res = await client.from('maestras').upsert(basePayload);
  }
  if (res.error) {
    return { ok: false, error: `Error en maestras: ${res.error.message}` };
  }
  return { ok: true };
}

export async function removeMaestraFromSupabase(
  config: SupabaseConnectionConfig,
  id: string
): Promise<{ ok: boolean; error?: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client) return { ok: true };
  const res = await client.from('maestras').delete().eq('id', id);
  if (res.error) {
    return { ok: false, error: res.error.message };
  }
  return { ok: true };
}

export async function pushEstudianteAndBoleta(
  config: SupabaseConnectionConfig,
  estudiante: Estudiante,
  boleta: BoletaInforme
): Promise<{ ok: boolean; error?: string }> {
  const estRes = await pushEstudiantesBatch(config, [estudiante]);
  if (!estRes.ok) {
    return estRes;
  }
  return pushBoletasBatch(config, [boleta]);
}

export async function removeEstudianteFromSupabase(
  config: SupabaseConnectionConfig,
  estudianteId: string
): Promise<{ ok: boolean; error?: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client) return { ok: true };
  const res = await client.from('estudiantes').delete().eq('id', estudianteId);
  if (res.error) {
    return { ok: false, error: res.error.message };
  }
  return { ok: true };
}

export async function pushActiveTemplateToSupabase(
  config: SupabaseConnectionConfig,
  doc: TemplateDocument
): Promise<{ ok: boolean; error?: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client) return { ok: true };
  const activeId = doc.id || 'tpl_boleta_pedagogica';
  await client
    .from('plantillas_fpdf')
    .update({ es_activa: false })
    .neq('id', activeId)
    .not('id', 'like', 'sys_%');
  const res = await client.from('plantillas_fpdf').upsert({
    id: activeId,
    nombre: doc.name || 'Boleta Pedagógica',
    documento: doc,
    es_activa: true,
    updated_at: new Date().toISOString(),
  });
  if (res.error) {
    return { ok: false, error: res.error.message };
  }
  return { ok: true };
}

export async function fetchAllPlantillasFromSupabase(
  config: SupabaseConnectionConfig
): Promise<{
  ok: boolean;
  plantillas?: SupabasePlantillaItem[];
  error?: string;
}> {
  const client = createSupabaseClientInstance(config);
  if (!client) {
    return { ok: false, error: 'Credenciales de Supabase no configuradas.' };
  }
  const res = await client
    .from('plantillas_fpdf')
    .select('*')
    .not('id', 'like', 'sys_%')
    .order('updated_at', { ascending: false })
    .limit(40);
  if (res.error) {
    return { ok: false, error: res.error.message };
  }
  const rows = Array.isArray(res.data) ? res.data : [];
  const plantillas: SupabasePlantillaItem[] = rows
    .map((row) => {
      const rec = row as Record<string, unknown>;
      const parsed = parsePlantillaDoc(rec.documento);
      if (!parsed) return null;
      const id = String(rec.id ?? parsed.id ?? '');
      if (!id) return null;
      return {
        id,
        nombre: String(rec.nombre ?? parsed.name ?? 'Plantilla'),
        esActiva: Boolean(rec.es_activa),
        updatedAt: String(rec.updated_at ?? parsed.updatedAt ?? ''),
        documento: { ...parsed, id },
      };
    })
    .filter((item): item is SupabasePlantillaItem => Boolean(item));
  return { ok: true, plantillas };
}

export async function deletePlantillaFromSupabase(
  config: SupabaseConnectionConfig,
  plantillaId: string
): Promise<{ ok: boolean; error?: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client) return { ok: true };
  if (!plantillaId || plantillaId.startsWith('sys_')) {
    return { ok: false, error: 'ID de plantilla inválido.' };
  }
  const res = await client
    .from('plantillas_fpdf')
    .delete()
    .eq('id', plantillaId);
  if (res.error) {
    return { ok: false, error: res.error.message };
  }
  return { ok: true };
}

export async function pushIndicadoresBancoToSupabase(
  config: SupabaseConnectionConfig,
  indicadoresBanco: Partial<Record<GradoEscolar, IndicadorBase[]>>
): Promise<{ ok: boolean; error?: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client) return { ok: true };
  const res = await client.from('plantillas_fpdf').upsert({
    id: INDICADORES_BANCO_DOC_ID,
    nombre: '__indicadores_banco__',
    documento: indicadoresBanco,
    es_activa: false,
    updated_at: new Date().toISOString(),
  });
  if (res.error) {
    return { ok: false, error: res.error.message };
  }
  return { ok: true };
}

export async function pushIndicadoresOrdenToSupabase(
  config: SupabaseConnectionConfig,
  ordenPorGrado: Partial<Record<GradoEscolar, string[]>>,
  ordenPorEstudiante: Record<string, string[]> = {}
): Promise<{ ok: boolean; error?: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client) return { ok: true };
  const res = await client.from('plantillas_fpdf').upsert({
    id: INDICADORES_ORDEN_DOC_ID,
    nombre: '__indicadores_orden__',
    documento: {
      porGrado: ordenPorGrado,
      porEstudiante: ordenPorEstudiante,
    },
    es_activa: false,
    updated_at: new Date().toISOString(),
  });
  if (res.error) {
    return { ok: false, error: res.error.message };
  }
  return { ok: true };
}

export async function pushProfesoresExtraacademicaToSupabase(
  config: SupabaseConnectionConfig,
  profesores: ProfesorExtraacademica[]
): Promise<{ ok: boolean; error?: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client) return { ok: true };
  const res = await client.from('plantillas_fpdf').upsert({
    id: EXTRA_PROFESORES_DOC_ID,
    nombre: '__extraacademica_profesores__',
    documento: profesores,
    es_activa: false,
    updated_at: new Date().toISOString(),
  });
  if (res.error) {
    return { ok: false, error: res.error.message };
  }
  return { ok: true };
}

export async function pushSupervisoresToSupabase(
  config: SupabaseConnectionConfig,
  supervisores: Supervisor[]
): Promise<{ ok: boolean; error?: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client) return { ok: true };
  const res = await client.from('plantillas_fpdf').upsert({
    id: SUPERVISORES_DOC_ID,
    nombre: '__supervisores__',
    documento: supervisores,
    es_activa: false,
    updated_at: new Date().toISOString(),
  });
  if (res.error) {
    return { ok: false, error: res.error.message };
  }
  return { ok: true };
}

export async function pushAdministradoresToSupabase(
  config: SupabaseConnectionConfig,
  administradores: Administrador[]
): Promise<{ ok: boolean; error?: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client) return { ok: true };
  const res = await client.from('plantillas_fpdf').upsert({
    id: ADMINISTRADORES_DOC_ID,
    nombre: '__administradores__',
    documento: administradores,
    es_activa: false,
    updated_at: new Date().toISOString(),
  });
  if (res.error) {
    return { ok: false, error: res.error.message };
  }
  return { ok: true };
}

export async function pushExtraacademicaIndicadoresToSupabase(
  config: SupabaseConnectionConfig,
  banco: ExtraacademicaIndicadoresBanco
): Promise<{ ok: boolean; error?: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client) return { ok: true };
  const res = await client.from('plantillas_fpdf').upsert({
    id: EXTRA_INDICADORES_DOC_ID,
    nombre: '__extraacademica_indicadores__',
    documento: banco,
    es_activa: false,
    updated_at: new Date().toISOString(),
  });
  if (res.error) {
    return { ok: false, error: res.error.message };
  }
  return { ok: true };
}

export async function pushExtraacademicaEvaluacionesToSupabase(
  config: SupabaseConnectionConfig,
  evaluaciones: ExtraacademicaEvaluacionesMap
): Promise<{ ok: boolean; error?: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client) return { ok: true };
  const res = await client.from('plantillas_fpdf').upsert({
    id: EXTRA_EVALUACIONES_DOC_ID,
    nombre: '__extraacademica_evaluaciones__',
    documento: evaluaciones,
    es_activa: false,
    updated_at: new Date().toISOString(),
  });
  if (res.error) {
    return { ok: false, error: res.error.message };
  }
  return { ok: true };
}

export async function pushAuditoriaActualizacionesToSupabase(
  config: SupabaseConnectionConfig,
  auditoria: AuditoriaActualizaciones
): Promise<{ ok: boolean; error?: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client) return { ok: true };
  const res = await client.from('plantillas_fpdf').upsert({
    id: AUDITORIA_DOC_ID,
    nombre: '__auditoria_actualizaciones__',
    documento: auditoria,
    es_activa: false,
    updated_at: new Date().toISOString(),
  });
  if (res.error) {
    return { ok: false, error: res.error.message };
  }
  return { ok: true };
}

export async function checkLapsosTablesInSupabase(
  config: SupabaseConnectionConfig
): Promise<{
  ok: boolean;
  periodosLapsosExists: boolean;
  boletasLapsosExists: boolean;
  historialPeriodosExists: boolean;
}> {
  const client = createSupabaseClientInstance(config);
  if (!client) {
    return {
      ok: false,
      periodosLapsosExists: false,
      boletasLapsosExists: false,
      historialPeriodosExists: false,
    };
  }
  const [r1, r2, r3] = await Promise.all([
    client.from('periodos_lapsos').select('id').limit(1),
    client.from('boletas_lapsos').select('id').limit(1),
    client.from('historial_periodos').select('id').limit(1),
  ]);
  return {
    ok: true,
    periodosLapsosExists: !r1.error || !isMissingTableError(r1.error.message),
    boletasLapsosExists: !r2.error || !isMissingTableError(r2.error.message),
    historialPeriodosExists: !r3.error || !isMissingTableError(r3.error.message),
  };
}

export async function pushControlPeriodosLapsosToSupabase(
  config: SupabaseConnectionConfig,
  control: ControlPeriodosLapsos
): Promise<{ ok: boolean; missingTables?: boolean; error?: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client) return { ok: true };

  const now = new Date().toISOString();
  const res = await client.from('periodos_lapsos').upsert({
    id: 'control_actual',
    periodo_escolar_actual: control.periodoEscolarActual,
    lapso_activo: control.lapsoActivo,
    estados_lapsos: control.estadosLapsos,
    lapsos_data: control.lapsosData,
    updated_at: now,
  });

  if (res.error && isMissingTableError(res.error.message)) {
    const fallbackRes = await client.from('plantillas_fpdf').upsert({
      id: PERIODOS_LAPSOS_DOC_ID,
      nombre: '__periodos_lapsos__',
      documento: control,
      es_activa: false,
      updated_at: now,
    });
    if (fallbackRes.error) {
      return { ok: false, error: fallbackRes.error.message };
    }
    return { ok: true, missingTables: true };
  }

  if (res.error) {
    return { ok: false, error: res.error.message };
  }

  // Sincroniza también las filas normalizadas en boletas_lapsos para el período actual
  const lapsoNums: NumeroLapso[] = [1, 2, 3];
  const boletaRows: Array<Record<string, unknown>> = [];
  for (const num of lapsoNums) {
    const snap = control.lapsosData[num];
    if (!snap || !Array.isArray(snap.boletas)) continue;
    for (const bol of snap.boletas) {
      boletaRows.push({
        id: `${control.periodoEscolarActual}__L${num}__${bol.estudianteId}`,
        periodo_escolar: control.periodoEscolarActual,
        lapso: num,
        estudiante_id: bol.estudianteId,
        grado: bol.grado,
        titulo: bol.titulo ?? 'INFORME PEDAGÓGICO – EDUCACIÓN PRIMARIA',
        docente_nombre: bol.docenteNombre ?? '',
        fecha_entrega: bol.fechaEntrega ?? '',
        proyecto_aprendizaje: bol.proyectoAprendizaje ?? '',
        indicadores: bol.indicadores ?? [],
        recomendaciones: bol.recomendaciones ?? '',
        updated_at: bol.updatedAt || now,
      });
    }
  }

  if (boletaRows.length > 0) {
    for (const chunk of chunkArray(boletaRows, 200)) {
      const bRes = await client
        .from('boletas_lapsos')
        .upsert(chunk, { onConflict: 'periodo_escolar,lapso,estudiante_id' });
      if (bRes.error && !isMissingTableError(bRes.error.message)) {
        return { ok: false, error: `Error en boletas_lapsos: ${bRes.error.message}` };
      }
    }
  }

  // Mantiene también sys_periodos_lapsos actualizado como espejo secundario
  await client.from('plantillas_fpdf').upsert({
    id: PERIODOS_LAPSOS_DOC_ID,
    nombre: '__periodos_lapsos__',
    documento: control,
    es_activa: false,
    updated_at: now,
  });

  return { ok: true };
}

export async function pushHistorialPeriodosToSupabase(
  config: SupabaseConnectionConfig,
  historial: HistorialPeriodoEscolar[]
): Promise<{ ok: boolean; missingTables?: boolean; error?: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client) return { ok: true };
  const now = new Date().toISOString();

  if (historial.length > 0) {
    const payload = historial.map((item) => ({
      id: item.id,
      periodo_escolar: item.periodoEscolar,
      creado_at: item.creadoAt || now,
      creado_por_nombre: item.creadoPorNombre,
      creado_por_usuario: item.creadoPorUsuario,
      nota: item.nota ?? '',
      snapshot: item,
    }));
    const res = await client.from('historial_periodos').upsert(payload);
    if (res.error && isMissingTableError(res.error.message)) {
      const fallbackRes = await client.from('plantillas_fpdf').upsert({
        id: HISTORIAL_PERIODOS_DOC_ID,
        nombre: '__historial_periodos__',
        documento: historial,
        es_activa: false,
        updated_at: now,
      });
      if (fallbackRes.error) {
        return { ok: false, error: fallbackRes.error.message };
      }
      return { ok: true, missingTables: true };
    }
    if (res.error) {
      return { ok: false, error: res.error.message };
    }
  }

  await client.from('plantillas_fpdf').upsert({
    id: HISTORIAL_PERIODOS_DOC_ID,
    nombre: '__historial_periodos__',
    documento: historial,
    es_activa: false,
    updated_at: now,
  });

  return { ok: true };
}

export async function clearDatabaseInSupabase(
  config: SupabaseConnectionConfig,
  options: { includeMaestras: boolean }
): Promise<{ ok: boolean; error?: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client) {
    return { ok: true };
  }

  const rBol = await client.from('boletas_indicadores').delete().neq('id', '');
  if (rBol.error) {
    return { ok: false, error: `Error vaciando boletas: ${rBol.error.message}` };
  }

  const rEst = await client.from('estudiantes').delete().neq('id', '');
  if (rEst.error) {
    return { ok: false, error: `Error vaciando estudiantes: ${rEst.error.message}` };
  }

  if (options.includeMaestras) {
    const rMae = await client.from('maestras').delete().neq('id', '');
    if (rMae.error) {
      return { ok: false, error: `Error vaciando maestras: ${rMae.error.message}` };
    }
    await client.from('plantillas_fpdf').delete().eq('id', EXTRA_PROFESORES_DOC_ID);
    await client.from('plantillas_fpdf').delete().eq('id', SUPERVISORES_DOC_ID);
    await client.from('plantillas_fpdf').delete().eq('id', ADMINISTRADORES_DOC_ID);
  }

  await client.from('plantillas_fpdf').delete().eq('id', INDICADORES_BANCO_DOC_ID);
  await client.from('plantillas_fpdf').delete().eq('id', INDICADORES_ORDEN_DOC_ID);
  await client.from('plantillas_fpdf').delete().eq('id', EXTRA_INDICADORES_DOC_ID);
  await client.from('plantillas_fpdf').delete().eq('id', EXTRA_EVALUACIONES_DOC_ID);
  await client.from('plantillas_fpdf').delete().eq('id', AUDITORIA_DOC_ID);

  const rInst = await client.from('instrumentos_evaluacion').delete().neq('id', '');
  if (rInst.error && !isMissingTableError(rInst.error.message)) {
    return {
      ok: false,
      error: `Error vaciando instrumentos: ${rInst.error.message}`,
    };
  }

  return { ok: true };
}

export async function pushInstrumentoEvaluacion(
  config: SupabaseConnectionConfig,
  instrumento: InstrumentoEvaluacion
): Promise<{ ok: boolean; missingTable?: boolean; error?: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client) return { ok: true };

  const now = new Date().toISOString();
  const payload = {
    id: instrumento.id,
    grado: instrumento.grado,
    titulo: instrumento.titulo.trim() || 'Instrumento de Evaluación',
    tipo: instrumento.tipo,
    area_aprendizaje: instrumento.areaAprendizaje ?? '',
    proyecto_aprendizaje: instrumento.proyectoAprendizaje ?? '',
    lapso: instrumento.lapso ?? '',
    fecha_aplicacion: instrumento.fechaAplicacion ?? '',
    escalas: instrumento.escalas ?? [],
    criterios: instrumento.criterios ?? [],
    observaciones: instrumento.observaciones ?? '',
    evaluaciones: instrumento.evaluaciones ?? {},
    created_at: instrumento.createdAt || now,
    updated_at: now,
  };

  const res = await client.from('instrumentos_evaluacion').upsert(payload);
  if (res.error) {
    return {
      ok: false,
      missingTable: isMissingTableError(res.error.message),
      error: res.error.message,
    };
  }
  return { ok: true };
}

export async function pushInstrumentosBatch(
  config: SupabaseConnectionConfig,
  instrumentos: InstrumentoEvaluacion[]
): Promise<{ ok: boolean; missingTable?: boolean; error?: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client || instrumentos.length === 0) return { ok: true };

  const now = new Date().toISOString();
  const payload = instrumentos.map((inst) => ({
    id: inst.id,
    grado: inst.grado,
    titulo: inst.titulo.trim() || 'Instrumento de Evaluación',
    tipo: inst.tipo,
    area_aprendizaje: inst.areaAprendizaje ?? '',
    proyecto_aprendizaje: inst.proyectoAprendizaje ?? '',
    lapso: inst.lapso ?? '',
    fecha_aplicacion: inst.fechaAplicacion ?? '',
    escalas: inst.escalas ?? [],
    criterios: inst.criterios ?? [],
    observaciones: inst.observaciones ?? '',
    evaluaciones: inst.evaluaciones ?? {},
    created_at: inst.createdAt || now,
    updated_at: inst.updatedAt || now,
  }));

  const res = await client.from('instrumentos_evaluacion').upsert(payload);
  if (res.error) {
    return {
      ok: false,
      missingTable: isMissingTableError(res.error.message),
      error: res.error.message,
    };
  }
  return { ok: true };
}

export async function removeInstrumentoEvaluacionFromSupabase(
  config: SupabaseConnectionConfig,
  id: string
): Promise<{ ok: boolean; missingTable?: boolean; error?: string }> {
  const client = createSupabaseClientInstance(config);
  if (!client) return { ok: true };

  const res = await client.from('instrumentos_evaluacion').delete().eq('id', id);
  if (res.error) {
    return {
      ok: false,
      missingTable: isMissingTableError(res.error.message),
      error: res.error.message,
    };
  }
  return { ok: true };
}
