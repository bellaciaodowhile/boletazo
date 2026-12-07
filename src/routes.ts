import { GRADOS_ESCOLARES, GradoEscolar, UserSession, WorkspaceSection, hasSessionGradeAccess } from './types/school';
import type { WorkspaceTab } from './components/HeaderBar';

export const APP_ROUTES = {
  root: '/',
  login: '/login',
  boletas: '/boletas',
  boletasEncabezado: '/boletas/encabezado',
  boletasMiPerfil: '/boletas/mi-perfil',
  indicadores: '/indicadores',
  directoraMaestras: '/directora-maestras',
  importarPdfs: '/importar-pdfs',
  instrumentos: '/instrumentos',
  plantilla: '/plantilla',
  editorLegacy: '/editor',
  supabase: '/supabase',
} as const;

export const GRADO_TO_SLUG: Record<GradoEscolar, string> = {
  '1er Nivel': '1er-nivel',
  '2do Nivel': '2do-nivel',
  '3er Nivel': '3er-nivel',
  '1er Grado': '1er-grado',
  '2do Grado': '2do-grado',
  '3er Grado': '3er-grado',
  '4to Grado': '4to-grado',
  '5to Grado': '5to-grado',
  '6to Grado': '6to-grado',
};

export const SLUG_TO_GRADO: Record<string, GradoEscolar> = Object.fromEntries(
  GRADOS_ESCOLARES.map((g) => [GRADO_TO_SLUG[g], g])
) as Record<string, GradoEscolar>;

export function getStudentBoletaRoute(studentId: string): string {
  return `${APP_ROUTES.boletas}/estudiante/${encodeURIComponent(studentId)}`;
}

export function getGradeBoletasRoute(grado: GradoEscolar | 'Todos'): string {
  if (grado === 'Todos') return APP_ROUTES.boletas;
  return `${APP_ROUTES.boletas}/grado/${GRADO_TO_SLUG[grado]}`;
}

export function getIndicadoresRoute(grado?: GradoEscolar | null): string {
  if (!grado) return APP_ROUTES.indicadores;
  return `${APP_ROUTES.indicadores}/${GRADO_TO_SLUG[grado]}`;
}

export type ParsedRoute =
  | { kind: 'root' }
  | { kind: 'login' }
  | {
      kind: 'boletas';
      studentId: string | null;
      gradeFilter: GradoEscolar | null;
      showHeaderPanel: boolean;
      showTeacherProfilePanel: boolean;
    }
  | {
      kind: 'indicadores';
      grado: GradoEscolar | null;
      invalidSlug: boolean;
    }
  | { kind: 'directora_maestras' }
  | { kind: 'importar_pdfs' }
  | { kind: 'instrumentos' }
  | { kind: 'plantilla'; isLegacyAlias?: boolean }
  | { kind: 'supabase' }
  | { kind: 'not_found' };

export function parseAppRoute(pathname: string): ParsedRoute {
  const cleaned =
    pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname || '/';

  if (cleaned === '/') return { kind: 'root' };
  if (cleaned === APP_ROUTES.login) return { kind: 'login' };

  if (cleaned === APP_ROUTES.boletas) {
    return {
      kind: 'boletas',
      studentId: null,
      gradeFilter: null,
      showHeaderPanel: false,
      showTeacherProfilePanel: false,
    };
  }

  if (cleaned === APP_ROUTES.boletasEncabezado) {
    return {
      kind: 'boletas',
      studentId: null,
      gradeFilter: null,
      showHeaderPanel: true,
      showTeacherProfilePanel: false,
    };
  }

  if (cleaned === APP_ROUTES.boletasMiPerfil) {
    return {
      kind: 'boletas',
      studentId: null,
      gradeFilter: null,
      showHeaderPanel: false,
      showTeacherProfilePanel: true,
    };
  }

  if (cleaned.startsWith(`${APP_ROUTES.boletas}/estudiante/`)) {
    const rawId = cleaned.slice(`${APP_ROUTES.boletas}/estudiante/`.length);
    if (!rawId || rawId.includes('/')) return { kind: 'not_found' };
    try {
      return {
        kind: 'boletas',
        studentId: decodeURIComponent(rawId),
        gradeFilter: null,
        showHeaderPanel: false,
        showTeacherProfilePanel: false,
      };
    } catch {
      return { kind: 'not_found' };
    }
  }

  if (cleaned.startsWith(`${APP_ROUTES.boletas}/grado/`)) {
    const slug = cleaned.slice(`${APP_ROUTES.boletas}/grado/`.length).toLowerCase();
    const grado = SLUG_TO_GRADO[slug];
    if (!grado) return { kind: 'not_found' };
    return {
      kind: 'boletas',
      studentId: null,
      gradeFilter: grado,
      showHeaderPanel: false,
      showTeacherProfilePanel: false,
    };
  }

  if (cleaned === APP_ROUTES.indicadores) {
    return { kind: 'indicadores', grado: null, invalidSlug: false };
  }

  if (cleaned.startsWith(`${APP_ROUTES.indicadores}/`)) {
    const slug = cleaned.slice(`${APP_ROUTES.indicadores}/`.length).toLowerCase();
    if (!slug || slug.includes('/')) {
      return { kind: 'indicadores', grado: null, invalidSlug: true };
    }
    const grado = SLUG_TO_GRADO[slug];
    return {
      kind: 'indicadores',
      grado: grado ?? null,
      invalidSlug: !grado,
    };
  }

  if (cleaned === APP_ROUTES.directoraMaestras) {
    return { kind: 'directora_maestras' };
  }

  if (cleaned === APP_ROUTES.importarPdfs) {
    return { kind: 'importar_pdfs' };
  }

  if (cleaned === APP_ROUTES.instrumentos) {
    return { kind: 'instrumentos' };
  }

  if (cleaned === APP_ROUTES.plantilla) {
    return { kind: 'plantilla', isLegacyAlias: false };
  }

  if (cleaned === APP_ROUTES.editorLegacy) {
    return { kind: 'plantilla', isLegacyAlias: true };
  }

  if (cleaned === APP_ROUTES.supabase) {
    return { kind: 'supabase' };
  }

  return { kind: 'not_found' };
}

export function getRouteForWorkspace(
  tab: WorkspaceTab,
  section: WorkspaceSection,
  grado?: GradoEscolar | null
): string {
  if (tab === 'editor') return APP_ROUTES.plantilla;
  if (tab === 'supabase') return APP_ROUTES.supabase;
  switch (section) {
    case 'indicadores':
      return getIndicadoresRoute(grado);
    case 'plantel_maestras':
      return APP_ROUTES.directoraMaestras;
    case 'importar_pdfs':
      return APP_ROUTES.importarPdfs;
    case 'instrumentos_beta':
      return APP_ROUTES.instrumentos;
    case 'boletas':
    default:
      return APP_ROUTES.boletas;
  }
}

export function sanitizePostLoginRedirect(
  rawRedirect: string | null | undefined,
  session: UserSession
): string {
  if (!rawRedirect || !rawRedirect.startsWith('/') || rawRedirect.startsWith('//')) {
    return APP_ROUTES.boletas;
  }
  const cleanPath = rawRedirect.split('?')[0].split('#')[0];
  const parsed = parseAppRoute(cleanPath);

  if (
    parsed.kind === 'root' ||
    parsed.kind === 'login' ||
    parsed.kind === 'not_found'
  ) {
    return APP_ROUTES.boletas;
  }

  if (
    session.role !== 'admin' &&
    (parsed.kind === 'directora_maestras' ||
      parsed.kind === 'importar_pdfs' ||
      parsed.kind === 'instrumentos' ||
      parsed.kind === 'plantilla' ||
      parsed.kind === 'supabase')
  ) {
    return APP_ROUTES.boletas;
  }

  if (session.role === 'admin' && parsed.kind === 'boletas' && parsed.showTeacherProfilePanel) {
    return APP_ROUTES.boletas;
  }

  if (
    parsed.kind === 'indicadores' &&
    parsed.grado &&
    !hasSessionGradeAccess(session, parsed.grado)
  ) {
    return APP_ROUTES.indicadores;
  }

  if (
    parsed.kind === 'boletas' &&
    parsed.gradeFilter &&
    !hasSessionGradeAccess(session, parsed.gradeFilter)
  ) {
    return APP_ROUTES.boletas;
  }

  return parsed.kind === 'plantilla' && parsed.isLegacyAlias
    ? APP_ROUTES.plantilla
    : cleanPath;
}

export function getRouteDocumentTitle(parsed: ParsedRoute, authenticated: boolean): string {
  if (!authenticated || parsed.kind === 'login') {
    return 'Iniciar sesión — Boletazo';
  }
  switch (parsed.kind) {
    case 'boletas':
      if (parsed.showHeaderPanel) return 'Encabezado y proyecto — Boletazo';
      if (parsed.showTeacherProfilePanel) return 'Mis datos — Boletazo';
      if (parsed.gradeFilter) return `Boletas ${parsed.gradeFilter} — Boletazo`;
      return 'Estudiantes y Boletas — Boletazo';
    case 'indicadores':
      return parsed.grado
        ? `Indicadores ${parsed.grado} — Boletazo`
        : 'Indicadores — Boletazo';
    case 'directora_maestras':
      return 'Directora y Maestras — Boletazo';
    case 'importar_pdfs':
      return 'Importar PDFs — Boletazo';
    case 'instrumentos':
      return 'Instrumentos (Beta) — Boletazo';
    case 'plantilla':
      return 'Editor de Plantilla — Boletazo';
    case 'supabase':
      return 'Configuración Supabase — Boletazo';
    case 'not_found':
      return 'Página no encontrada — Boletazo';
    default:
      return 'Boletazo — Gestión de Boletas y Plantillas Escolares';
  }
}

const SESSION_STORAGE_KEY = 'boletazo_active_session_v1';

export function loadStoredSession(): UserSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserSession>;
    if (
      (parsed.role === 'admin' || parsed.role === 'teacher') &&
      typeof parsed.usuario === 'string' &&
      parsed.usuario.trim().length > 0 &&
      typeof parsed.displayName === 'string'
    ) {
      return {
        role: parsed.role,
        displayName: parsed.displayName,
        usuario: parsed.usuario,
        grado: parsed.grado ?? null,
        grados: Array.isArray(parsed.grados) ? parsed.grados : undefined,
        maestraId: parsed.maestraId,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: UserSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}
