import {
  Administrador,
  BoletaInforme,
  Estudiante,
  GRADOS_ESCOLARES,
  GradoEscolar,
  INICIAL_NIVELES,
  Maestra,
  MateriaExtraacademica,
  ProfesorExtraacademica,
  Supervisor,
  compareAdministradores,
  compareMaestrasByGrado,
  compareProfesoresExtraacademica,
  compareSupervisores,
  getMaestraGrados,
  isInicialNivel,
  isMateriaExtraacademica,
} from '../types/school';

export const DEFAULT_ADMIN_USERNAME = 'admin';

export const RESERVED_ADMIN_USERNAMES = new Set([
  'admin',
  'administrador',
  'superadmin',
  'superadministrador',
  'directora',
]);

export const RESERVED_SUPERADMIN_USERNAMES = new Set([
  'admin',
  'superadmin',
  'superadministrador',
  'directora',
]);

export function normalizeTeacherUsername(raw: string): string {
  const clean = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '.')
    .replace(/[^a-z0-9_.-]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/_{2,}/g, '_')
    .replace(/^[._-]+|[._-]+$/g, '');
  return clean;
}

export function normalizeAdminUsername(raw: string): string {
  return normalizeTeacherUsername(raw);
}

export function isReservedAdminUsername(
  normUsername: string,
  activeAdminUsername?: string
): boolean {
  if (!normUsername) return false;
  if (RESERVED_ADMIN_USERNAMES.has(normUsername)) return true;
  const activeNorm = normalizeTeacherUsername(activeAdminUsername ?? '');
  return Boolean(activeNorm) && normUsername === activeNorm;
}

export function isReservedSuperAdminUsername(
  normUsername: string,
  activeSuperAdminUsername?: string
): boolean {
  if (!normUsername) return false;
  if (RESERVED_SUPERADMIN_USERNAMES.has(normUsername)) return true;
  const activeNorm = normalizeTeacherUsername(activeSuperAdminUsername ?? '');
  return Boolean(activeNorm) && normUsername === activeNorm;
}

export function validateAdminUsername(
  rawUsuario: string,
  existingMaestras: Maestra[],
  existingExtraTeachers: ProfesorExtraacademica[] = [],
  existingSupervisores: Supervisor[] = [],
  existingAdministradores: Administrador[] = []
): { valid: boolean; normalized: string; error?: string } {
  const normalized = normalizeAdminUsername(rawUsuario);
  if (!normalized) {
    return {
      valid: false,
      normalized: '',
      error: 'El usuario del Superadministrador es obligatorio (usa letras o números).',
    };
  }
  if (normalized.length < 3) {
    return {
      valid: false,
      normalized,
      error: 'El usuario del Superadministrador debe tener al menos 3 caracteres.',
    };
  }
  const conflict = existingMaestras.find(
    (m) => normalizeTeacherUsername(m.usuario ?? '') === normalized
  );
  if (conflict) {
    return {
      valid: false,
      normalized,
      error: `El usuario "${normalized}" ya está asignado a la maestra ${conflict.nombre}. Elige un usuario distinto para el Superadministrador.`,
    };
  }
  const extraConflict = existingExtraTeachers.find(
    (p) => normalizeTeacherUsername(p.usuario ?? '') === normalized
  );
  if (extraConflict) {
    return {
      valid: false,
      normalized,
      error: `El usuario "${normalized}" ya está asignado a ${extraConflict.nombre} (${extraConflict.materia}). Elige un usuario distinto para el Superadministrador.`,
    };
  }
  const supConflict = existingSupervisores.find(
    (s) => normalizeTeacherUsername(s.usuario ?? '') === normalized
  );
  if (supConflict) {
    return {
      valid: false,
      normalized,
      error: `El usuario "${normalized}" ya está asignado al supervisor ${supConflict.nombre}. Elige un usuario distinto para el Superadministrador.`,
    };
  }
  const adminConflict = existingAdministradores.find(
    (a) => normalizeTeacherUsername(a.usuario ?? '') === normalized
  );
  if (adminConflict) {
    return {
      valid: false,
      normalized,
      error: `El usuario "${normalized}" ya está asignado al administrador ${adminConflict.nombre}. Elige un usuario distinto para el Superadministrador.`,
    };
  }
  return { valid: true, normalized };
}

export function buildBaseUsernameSuggestion(
  nombre: string,
  grado: GradoEscolar,
  activeAdminUsername?: string
): string {
  const cleanedName = nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(prof|profa|lcda|lcdo|lic|dra|dr|maestra|docente)\b\.?/gi, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim();

  const words = cleanedName.split(/\s+/).filter((w) => w.length >= 2);
  if (words.length >= 2) {
    const candidate = normalizeTeacherUsername(`${words[0]}.${words[1]}`);
    if (candidate && !isReservedAdminUsername(candidate, activeAdminUsername)) {
      return candidate;
    }
  }
  if (words.length === 1) {
    const candidate = normalizeTeacherUsername(words[0]);
    if (candidate && !isReservedAdminUsername(candidate, activeAdminUsername)) {
      return candidate;
    }
  }

  if (isInicialNivel(grado)) return 'inicial';
  const primGrades = GRADOS_ESCOLARES.filter((g) => !isInicialNivel(g));
  const primIdx = primGrades.indexOf(grado);
  return primIdx >= 0 ? `grado${primIdx + 1}` : 'docente';
}

export function suggestUniqueTeacherUsername(
  nombre: string,
  grado: GradoEscolar,
  existingMaestras: Maestra[],
  excludeId?: string,
  activeAdminUsername?: string,
  existingExtraTeachers: ProfesorExtraacademica[] = [],
  existingSupervisores: Supervisor[] = [],
  existingAdministradores: Administrador[] = []
): string {
  const taken = new Set<string>(RESERVED_ADMIN_USERNAMES);
  const activeNorm = normalizeTeacherUsername(activeAdminUsername ?? '');
  if (activeNorm) taken.add(activeNorm);
  for (const m of existingMaestras) {
    if (excludeId && m.id === excludeId) continue;
    const norm = normalizeTeacherUsername(m.usuario ?? '');
    if (norm) taken.add(norm);
  }
  for (const p of existingExtraTeachers) {
    const norm = normalizeTeacherUsername(p.usuario ?? '');
    if (norm) taken.add(norm);
  }
  for (const s of existingSupervisores) {
    const norm = normalizeTeacherUsername(s.usuario ?? '');
    if (norm) taken.add(norm);
  }
  for (const a of existingAdministradores) {
    const norm = normalizeTeacherUsername(a.usuario ?? '');
    if (norm) taken.add(norm);
  }

  const base =
    buildBaseUsernameSuggestion(nombre, grado, activeAdminUsername) || 'docente';
  if (!taken.has(base)) return base;

  let suffix = 2;
  while (taken.has(`${base}_${suffix}`)) {
    suffix += 1;
  }
  return `${base}_${suffix}`;
}

export function validateTeacherUsername(
  rawUsuario: string,
  existingMaestras: Maestra[],
  excludeId?: string,
  activeAdminUsername?: string,
  existingExtraTeachers: ProfesorExtraacademica[] = [],
  existingSupervisores: Supervisor[] = [],
  existingAdministradores: Administrador[] = []
): { valid: boolean; normalized: string; error?: string } {
  const normalized = normalizeTeacherUsername(rawUsuario);
  if (!normalized) {
    return {
      valid: false,
      normalized: '',
      error: 'El usuario de acceso es obligatorio (usa letras o números).',
    };
  }
  if (normalized.length < 3) {
    return {
      valid: false,
      normalized,
      error: 'El usuario debe tener al menos 3 caracteres.',
    };
  }
  if (isReservedAdminUsername(normalized, activeAdminUsername)) {
    return {
      valid: false,
      normalized,
      error: `El usuario "${normalized}" está reservado para la administración del plantel.`,
    };
  }
  const conflict = existingMaestras.find(
    (m) =>
      m.id !== excludeId &&
      normalizeTeacherUsername(m.usuario ?? '') === normalized
  );
  if (conflict) {
    return {
      valid: false,
      normalized,
      error: `El usuario "${normalized}" ya está asignado a ${conflict.nombre}.`,
    };
  }
  const extraConflict = existingExtraTeachers.find(
    (p) => normalizeTeacherUsername(p.usuario ?? '') === normalized
  );
  if (extraConflict) {
    return {
      valid: false,
      normalized,
      error: `El usuario "${normalized}" ya está asignado al profesor ${extraConflict.nombre} (${extraConflict.materia}).`,
    };
  }
  const supConflict = existingSupervisores.find(
    (s) => normalizeTeacherUsername(s.usuario ?? '') === normalized
  );
  if (supConflict) {
    return {
      valid: false,
      normalized,
      error: `El usuario "${normalized}" ya está asignado al supervisor ${supConflict.nombre}.`,
    };
  }
  const adminConflict = existingAdministradores.find(
    (a) => normalizeTeacherUsername(a.usuario ?? '') === normalized
  );
  if (adminConflict) {
    return {
      valid: false,
      normalized,
      error: `El usuario "${normalized}" ya está asignado al administrador ${adminConflict.nombre}.`,
    };
  }
  return { valid: true, normalized };
}

function materiaFallbackSlug(materia: MateriaExtraacademica): string {
  switch (materia) {
    case 'Robótica':
      return 'robotica';
    case 'Inglés':
      return 'ingles';
    case 'Música':
      return 'musica';
  }
}

export function suggestUniqueExtraTeacherUsername(
  nombre: string,
  materia: MateriaExtraacademica,
  existingExtraTeachers: ProfesorExtraacademica[],
  existingMaestras: Maestra[],
  excludeId?: string,
  activeAdminUsername?: string,
  existingSupervisores: Supervisor[] = [],
  existingAdministradores: Administrador[] = []
): string {
  const taken = new Set<string>(RESERVED_ADMIN_USERNAMES);
  const activeNorm = normalizeTeacherUsername(activeAdminUsername ?? '');
  if (activeNorm) taken.add(activeNorm);
  for (const m of existingMaestras) {
    const norm = normalizeTeacherUsername(m.usuario ?? '');
    if (norm) taken.add(norm);
  }
  for (const p of existingExtraTeachers) {
    if (excludeId && p.id === excludeId) continue;
    const norm = normalizeTeacherUsername(p.usuario ?? '');
    if (norm) taken.add(norm);
  }
  for (const s of existingSupervisores) {
    const norm = normalizeTeacherUsername(s.usuario ?? '');
    if (norm) taken.add(norm);
  }
  for (const a of existingAdministradores) {
    const norm = normalizeTeacherUsername(a.usuario ?? '');
    if (norm) taken.add(norm);
  }

  const cleanedName = nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(prof|profa|lcda|lcdo|lic|dra|dr|maestra|docente)\b\.?/gi, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim();
  const words = cleanedName.split(/\s+/).filter((w) => w.length >= 2);
  let base = '';
  if (words.length >= 2) {
    base = normalizeTeacherUsername(`${words[0]}.${words[1]}`);
  } else if (words.length === 1) {
    base = normalizeTeacherUsername(words[0]);
  }
  if (!base || isReservedAdminUsername(base, activeAdminUsername)) {
    base = materiaFallbackSlug(materia);
  }

  if (!taken.has(base)) return base;

  const withMateria = `${base}.${materiaFallbackSlug(materia)}`;
  if (!taken.has(withMateria)) return withMateria;

  let suffix = 2;
  while (taken.has(`${base}_${suffix}`)) {
    suffix += 1;
  }
  return `${base}_${suffix}`;
}

export function validateExtraTeacherUsername(
  rawUsuario: string,
  existingExtraTeachers: ProfesorExtraacademica[],
  existingMaestras: Maestra[],
  excludeId?: string,
  activeAdminUsername?: string,
  existingSupervisores: Supervisor[] = [],
  existingAdministradores: Administrador[] = []
): { valid: boolean; normalized: string; error?: string } {
  const normalized = normalizeTeacherUsername(rawUsuario);
  if (!normalized) {
    return {
      valid: false,
      normalized: '',
      error: 'El usuario de acceso es obligatorio (usa letras o números).',
    };
  }
  if (normalized.length < 3) {
    return {
      valid: false,
      normalized,
      error: 'El usuario debe tener al menos 3 caracteres.',
    };
  }
  if (isReservedAdminUsername(normalized, activeAdminUsername)) {
    return {
      valid: false,
      normalized,
      error: `El usuario "${normalized}" está reservado para la administración del plantel.`,
    };
  }
  const extraConflict = existingExtraTeachers.find(
    (p) =>
      p.id !== excludeId &&
      normalizeTeacherUsername(p.usuario ?? '') === normalized
  );
  if (extraConflict) {
    return {
      valid: false,
      normalized,
      error: `El usuario "${normalized}" ya está asignado a ${extraConflict.nombre} (${extraConflict.materia}).`,
    };
  }
  const maestraConflict = existingMaestras.find(
    (m) => normalizeTeacherUsername(m.usuario ?? '') === normalized
  );
  if (maestraConflict) {
    return {
      valid: false,
      normalized,
      error: `El usuario "${normalized}" ya está asignado a la maestra ${maestraConflict.nombre}.`,
    };
  }
  const supConflict = existingSupervisores.find(
    (s) => normalizeTeacherUsername(s.usuario ?? '') === normalized
  );
  if (supConflict) {
    return {
      valid: false,
      normalized,
      error: `El usuario "${normalized}" ya está asignado al supervisor ${supConflict.nombre}.`,
    };
  }
  const adminConflict = existingAdministradores.find(
    (a) => normalizeTeacherUsername(a.usuario ?? '') === normalized
  );
  if (adminConflict) {
    return {
      valid: false,
      normalized,
      error: `El usuario "${normalized}" ya está asignado al administrador ${adminConflict.nombre}.`,
    };
  }
  return { valid: true, normalized };
}

export function normalizeExistingProfesoresExtraSafe(
  profesores: ProfesorExtraacademica[],
  existingMaestras: Maestra[],
  activeAdminUsername?: string,
  existingSupervisores: Supervisor[] = [],
  existingAdministradores: Administrador[] = []
): ProfesorExtraacademica[] {
  const used = new Set<string>(RESERVED_ADMIN_USERNAMES);
  const activeNorm = normalizeTeacherUsername(activeAdminUsername ?? '');
  if (activeNorm) used.add(activeNorm);
  for (const m of existingMaestras) {
    const norm = normalizeTeacherUsername(m.usuario ?? '');
    if (norm) used.add(norm);
  }
  for (const s of existingSupervisores) {
    const norm = normalizeTeacherUsername(s.usuario ?? '');
    if (norm) used.add(norm);
  }
  for (const a of existingAdministradores) {
    const norm = normalizeTeacherUsername(a.usuario ?? '');
    if (norm) used.add(norm);
  }

  const result: ProfesorExtraacademica[] = [];
  for (const p of profesores) {
    const materia: MateriaExtraacademica = isMateriaExtraacademica(p.materia)
      ? p.materia
      : 'Robótica';
    const rawNorm = normalizeTeacherUsername(p.usuario ?? '');
    let finalUser = rawNorm;
    if (!finalUser || used.has(finalUser)) {
      finalUser = suggestUniqueExtraTeacherUsername(
        p.nombre,
        materia,
        result,
        existingMaestras,
        p.id,
        activeAdminUsername,
        existingSupervisores,
        existingAdministradores
      );
    }
    used.add(finalUser);
    result.push({
      id: p.id,
      nombre: p.nombre.trim() || `Profesor de ${materia}`,
      materia,
      usuario: finalUser,
      activa: p.activa === undefined ? true : Boolean(p.activa),
      createdAt: p.createdAt || new Date().toISOString(),
    });
  }

  return result.sort(compareProfesoresExtraacademica);
}

export function suggestUniqueSupervisorUsername(
  nombre: string,
  existingSupervisores: Supervisor[],
  existingMaestras: Maestra[],
  existingExtraTeachers: ProfesorExtraacademica[],
  excludeId?: string,
  activeAdminUsername?: string,
  existingAdministradores: Administrador[] = []
): string {
  const taken = new Set<string>(RESERVED_ADMIN_USERNAMES);
  const activeNorm = normalizeTeacherUsername(activeAdminUsername ?? '');
  if (activeNorm) taken.add(activeNorm);
  for (const m of existingMaestras) {
    const norm = normalizeTeacherUsername(m.usuario ?? '');
    if (norm) taken.add(norm);
  }
  for (const p of existingExtraTeachers) {
    const norm = normalizeTeacherUsername(p.usuario ?? '');
    if (norm) taken.add(norm);
  }
  for (const s of existingSupervisores) {
    if (excludeId && s.id === excludeId) continue;
    const norm = normalizeTeacherUsername(s.usuario ?? '');
    if (norm) taken.add(norm);
  }
  for (const a of existingAdministradores) {
    const norm = normalizeTeacherUsername(a.usuario ?? '');
    if (norm) taken.add(norm);
  }

  const cleanedName = nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(prof|profa|lcda|lcdo|lic|dra|dr|maestra|docente|supervisor|supervisora|coord|coordinador|coordinadora)\b\.?/gi, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim();
  const words = cleanedName.split(/\s+/).filter((w) => w.length >= 2);
  let base = '';
  if (words.length >= 2) {
    base = normalizeTeacherUsername(`${words[0]}.${words[1]}`);
  } else if (words.length === 1) {
    base = normalizeTeacherUsername(words[0]);
  }
  if (!base || isReservedAdminUsername(base, activeAdminUsername)) {
    base = 'supervisor';
  }

  if (!taken.has(base)) return base;

  const withSup = `${base}.sup`;
  if (!taken.has(withSup)) return withSup;

  let suffix = 2;
  while (taken.has(`${base}_${suffix}`)) {
    suffix += 1;
  }
  return `${base}_${suffix}`;
}

export function validateSupervisorUsername(
  rawUsuario: string,
  existingSupervisores: Supervisor[],
  existingMaestras: Maestra[],
  existingExtraTeachers: ProfesorExtraacademica[],
  excludeId?: string,
  activeAdminUsername?: string,
  existingAdministradores: Administrador[] = []
): { valid: boolean; normalized: string; error?: string } {
  const normalized = normalizeTeacherUsername(rawUsuario);
  if (!normalized) {
    return {
      valid: false,
      normalized: '',
      error: 'El usuario de acceso es obligatorio (usa letras o números).',
    };
  }
  if (normalized.length < 3) {
    return {
      valid: false,
      normalized,
      error: 'El usuario debe tener al menos 3 caracteres.',
    };
  }
  if (isReservedAdminUsername(normalized, activeAdminUsername)) {
    return {
      valid: false,
      normalized,
      error: `El usuario "${normalized}" está reservado para la administración del plantel.`,
    };
  }
  const supConflict = existingSupervisores.find(
    (s) =>
      s.id !== excludeId &&
      normalizeTeacherUsername(s.usuario ?? '') === normalized
  );
  if (supConflict) {
    return {
      valid: false,
      normalized,
      error: `El usuario "${normalized}" ya está asignado al supervisor ${supConflict.nombre}.`,
    };
  }
  const maestraConflict = existingMaestras.find(
    (m) => normalizeTeacherUsername(m.usuario ?? '') === normalized
  );
  if (maestraConflict) {
    return {
      valid: false,
      normalized,
      error: `El usuario "${normalized}" ya está asignado a la maestra ${maestraConflict.nombre}.`,
    };
  }
  const extraConflict = existingExtraTeachers.find(
    (p) => normalizeTeacherUsername(p.usuario ?? '') === normalized
  );
  if (extraConflict) {
    return {
      valid: false,
      normalized,
      error: `El usuario "${normalized}" ya está asignado a ${extraConflict.nombre} (${extraConflict.materia}).`,
    };
  }
  const adminConflict = existingAdministradores.find(
    (a) => normalizeTeacherUsername(a.usuario ?? '') === normalized
  );
  if (adminConflict) {
    return {
      valid: false,
      normalized,
      error: `El usuario "${normalized}" ya está asignado al administrador ${adminConflict.nombre}.`,
    };
  }
  return { valid: true, normalized };
}

export function normalizeExistingSupervisoresSafe(
  supervisores: Supervisor[],
  existingMaestras: Maestra[],
  existingExtraTeachers: ProfesorExtraacademica[],
  activeAdminUsername?: string,
  existingAdministradores: Administrador[] = []
): Supervisor[] {
  const used = new Set<string>(RESERVED_ADMIN_USERNAMES);
  const activeNorm = normalizeTeacherUsername(activeAdminUsername ?? '');
  if (activeNorm) used.add(activeNorm);
  for (const m of existingMaestras) {
    const norm = normalizeTeacherUsername(m.usuario ?? '');
    if (norm) used.add(norm);
  }
  for (const p of existingExtraTeachers) {
    const norm = normalizeTeacherUsername(p.usuario ?? '');
    if (norm) used.add(norm);
  }
  for (const a of existingAdministradores) {
    const norm = normalizeTeacherUsername(a.usuario ?? '');
    if (norm) used.add(norm);
  }

  const result: Supervisor[] = [];
  for (const s of supervisores) {
    const rawNorm = normalizeTeacherUsername(s.usuario ?? '');
    let finalUser = rawNorm;
    if (!finalUser || used.has(finalUser)) {
      finalUser = suggestUniqueSupervisorUsername(
        s.nombre,
        result,
        existingMaestras,
        existingExtraTeachers,
        s.id,
        activeAdminUsername,
        existingAdministradores
      );
    }
    used.add(finalUser);
    result.push({
      id: s.id,
      nombre: s.nombre.trim() || 'Supervisor',
      usuario: finalUser,
      activa: s.activa === undefined ? true : Boolean(s.activa),
      createdAt: s.createdAt || new Date().toISOString(),
    });
  }

  return result.sort(compareSupervisores);
}

export function suggestUniqueAdministradorUsername(
  nombre: string,
  existingAdministradores: Administrador[],
  existingMaestras: Maestra[],
  existingExtraTeachers: ProfesorExtraacademica[],
  existingSupervisores: Supervisor[],
  excludeId?: string,
  activeSuperAdminUsername?: string
): string {
  const taken = new Set<string>(RESERVED_SUPERADMIN_USERNAMES);
  const activeNorm = normalizeTeacherUsername(activeSuperAdminUsername ?? '');
  if (activeNorm) taken.add(activeNorm);
  for (const m of existingMaestras) {
    const norm = normalizeTeacherUsername(m.usuario ?? '');
    if (norm) taken.add(norm);
  }
  for (const p of existingExtraTeachers) {
    const norm = normalizeTeacherUsername(p.usuario ?? '');
    if (norm) taken.add(norm);
  }
  for (const s of existingSupervisores) {
    const norm = normalizeTeacherUsername(s.usuario ?? '');
    if (norm) taken.add(norm);
  }
  for (const a of existingAdministradores) {
    if (excludeId && a.id === excludeId) continue;
    const norm = normalizeTeacherUsername(a.usuario ?? '');
    if (norm) taken.add(norm);
  }

  const cleanedName = nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(prof|profa|lcda|lcdo|lic|dra|dr|admin|administrador|administradora)\b\.?/gi, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim();
  const words = cleanedName.split(/\s+/).filter((w) => w.length >= 2);
  let base = '';
  if (words.length >= 2) {
    base = normalizeTeacherUsername(`${words[0]}.${words[1]}`);
  } else if (words.length === 1) {
    base = normalizeTeacherUsername(words[0]);
  }
  if (!base || isReservedSuperAdminUsername(base, activeSuperAdminUsername)) {
    base = 'admin_plantel';
  }

  if (!taken.has(base)) return base;

  const withAdm = `${base}.adm`;
  if (!taken.has(withAdm)) return withAdm;

  let suffix = 2;
  while (taken.has(`${base}_${suffix}`)) {
    suffix += 1;
  }
  return `${base}_${suffix}`;
}

export function validateAdministradorUsername(
  rawUsuario: string,
  existingAdministradores: Administrador[],
  existingMaestras: Maestra[],
  existingExtraTeachers: ProfesorExtraacademica[],
  existingSupervisores: Supervisor[],
  excludeId?: string,
  activeSuperAdminUsername?: string
): { valid: boolean; normalized: string; error?: string } {
  const normalized = normalizeTeacherUsername(rawUsuario);
  if (!normalized) {
    return {
      valid: false,
      normalized: '',
      error: 'El usuario de acceso es obligatorio (usa letras o números).',
    };
  }
  if (normalized.length < 3) {
    return {
      valid: false,
      normalized,
      error: 'El usuario debe tener al menos 3 caracteres.',
    };
  }
  if (isReservedSuperAdminUsername(normalized, activeSuperAdminUsername)) {
    return {
      valid: false,
      normalized,
      error: `El usuario "${normalized}" está reservado para el Superadministrador.`,
    };
  }
  const admConflict = existingAdministradores.find(
    (a) =>
      a.id !== excludeId &&
      normalizeTeacherUsername(a.usuario ?? '') === normalized
  );
  if (admConflict) {
    return {
      valid: false,
      normalized,
      error: `El usuario "${normalized}" ya está asignado al administrador ${admConflict.nombre}.`,
    };
  }
  const maestraConflict = existingMaestras.find(
    (m) => normalizeTeacherUsername(m.usuario ?? '') === normalized
  );
  if (maestraConflict) {
    return {
      valid: false,
      normalized,
      error: `El usuario "${normalized}" ya está asignado a la maestra ${maestraConflict.nombre}.`,
    };
  }
  const extraConflict = existingExtraTeachers.find(
    (p) => normalizeTeacherUsername(p.usuario ?? '') === normalized
  );
  if (extraConflict) {
    return {
      valid: false,
      normalized,
      error: `El usuario "${normalized}" ya está asignado a ${extraConflict.nombre} (${extraConflict.materia}).`,
    };
  }
  const supConflict = existingSupervisores.find(
    (s) => normalizeTeacherUsername(s.usuario ?? '') === normalized
  );
  if (supConflict) {
    return {
      valid: false,
      normalized,
      error: `El usuario "${normalized}" ya está asignado al supervisor ${supConflict.nombre}.`,
    };
  }
  return { valid: true, normalized };
}

export function normalizeExistingAdministradoresSafe(
  administradores: Administrador[],
  existingMaestras: Maestra[],
  existingExtraTeachers: ProfesorExtraacademica[],
  existingSupervisores: Supervisor[],
  activeSuperAdminUsername?: string
): Administrador[] {
  const used = new Set<string>(RESERVED_SUPERADMIN_USERNAMES);
  const activeNorm = normalizeTeacherUsername(activeSuperAdminUsername ?? '');
  if (activeNorm) used.add(activeNorm);
  for (const m of existingMaestras) {
    const norm = normalizeTeacherUsername(m.usuario ?? '');
    if (norm) used.add(norm);
  }
  for (const p of existingExtraTeachers) {
    const norm = normalizeTeacherUsername(p.usuario ?? '');
    if (norm) used.add(norm);
  }
  for (const s of existingSupervisores) {
    const norm = normalizeTeacherUsername(s.usuario ?? '');
    if (norm) used.add(norm);
  }

  const result: Administrador[] = [];
  for (const a of administradores) {
    const rawNorm = normalizeTeacherUsername(a.usuario ?? '');
    let finalUser = rawNorm;
    if (!finalUser || used.has(finalUser)) {
      finalUser = suggestUniqueAdministradorUsername(
        a.nombre,
        result,
        existingMaestras,
        existingExtraTeachers,
        existingSupervisores,
        a.id,
        activeSuperAdminUsername
      );
    }
    used.add(finalUser);
    result.push({
      id: a.id,
      nombre: a.nombre.trim() || 'Administrador',
      usuario: finalUser,
      activa: a.activa === undefined ? true : Boolean(a.activa),
      createdAt: a.createdAt || new Date().toISOString(),
    });
  }

  return result.sort(compareAdministradores);
}

export function parseGradosField(
  rawGrados: unknown,
  fallbackGrado: GradoEscolar
): GradoEscolar[] {
  let list: string[] = [];
  if (Array.isArray(rawGrados)) {
    list = rawGrados.map(String);
  } else if (typeof rawGrados === 'string' && rawGrados.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(rawGrados);
      if (Array.isArray(parsed)) {
        list = parsed.map(String);
      }
    } catch {
      // Ignore malformed JSON string
    }
  }

  const valid = list.filter((g): g is GradoEscolar =>
    (GRADOS_ESCOLARES as string[]).includes(g)
  );
  if (isInicialNivel(fallbackGrado)) {
    return [...INICIAL_NIVELES];
  }
  if (valid.length > 0) {
    if (valid.some((g) => isInicialNivel(g))) {
      return [...INICIAL_NIVELES];
    }
    return valid;
  }
  return [fallbackGrado];
}

export interface MissingBoletaTeacherIssue {
  grado: GradoEscolar;
  docenteNombre: string;
  studentCount: number;
}

export interface TeacherDbAuditReport {
  totalMaestras: number;
  validActiveCount: number;
  maestrasWithoutUser: Maestra[];
  maestrasWithDuplicateOrReservedUser: Maestra[];
  inactiveMaestras: Maestra[];
  inicialMissingAllLevels: Maestra[];
  boletaTeachersWithoutAccount: MissingBoletaTeacherIssue[];
  hasIssues: boolean;
}

const GENERIC_TEACHER_NAMES = new Set([
  '',
  'docente de grado',
  'docente',
  'maestra',
  'profesor',
  'profesora',
  'por asignar',
  'sin asignar',
]);

function normalizePersonName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function auditTeacherAccounts(
  maestras: Maestra[],
  boletas: BoletaInforme[],
  estudiantes: Estudiante[],
  activeAdminUsername?: string
): TeacherDbAuditReport {
  const maestrasWithoutUser: Maestra[] = [];
  const maestrasWithDuplicateOrReservedUser: Maestra[] = [];
  const inactiveMaestras: Maestra[] = [];
  const inicialMissingAllLevels: Maestra[] = [];

  const userCounts = new Map<string, number>();
  for (const m of maestras) {
    const norm = normalizeTeacherUsername(m.usuario ?? '');
    if (norm) {
      userCounts.set(norm, (userCounts.get(norm) ?? 0) + 1);
    }
  }

  let validActiveCount = 0;

  for (const m of maestras) {
    const norm = normalizeTeacherUsername(m.usuario ?? '');
    const isMissingUser = !norm;
    const isDuplicateOrReserved =
      Boolean(norm) &&
      (isReservedAdminUsername(norm, activeAdminUsername) ||
        (userCounts.get(norm) ?? 0) > 1);
    const isInicialIncomplete =
      isInicialNivel(m.grado) &&
      (!m.grados || INICIAL_NIVELES.some((n) => !m.grados?.includes(n)));

    if (isMissingUser) maestrasWithoutUser.push(m);
    if (isDuplicateOrReserved) maestrasWithDuplicateOrReservedUser.push(m);
    if (!m.activa) inactiveMaestras.push(m);
    if (isInicialIncomplete) inicialMissingAllLevels.push(m);

    if (m.activa && !isMissingUser && !isDuplicateOrReserved) {
      validActiveCount += 1;
    }
  }

  // Detectar docentes en boletas o grados con estudiantes que no tienen cuenta de maestra
  const studentCountByGrade = new Map<GradoEscolar, number>();
  for (const est of estudiantes) {
    studentCountByGrade.set(
      est.grado,
      (studentCountByGrade.get(est.grado) ?? 0) + 1
    );
  }

  const boletaTeacherByGrade = new Map<GradoEscolar, string>();
  for (const bol of boletas) {
    const clean = bol.docenteNombre.trim();
    if (!clean) continue;
    const norm = normalizePersonName(clean);
    if (GENERIC_TEACHER_NAMES.has(norm)) continue;
    if (!boletaTeacherByGrade.has(bol.grado)) {
      boletaTeacherByGrade.set(bol.grado, clean);
    }
  }

  const boletaTeachersWithoutAccount: MissingBoletaTeacherIssue[] = [];
  let checkedInicial = false;

  for (const grado of GRADOS_ESCOLARES) {
    const isInicial = isInicialNivel(grado);
    if (isInicial && checkedInicial) continue;

    const matchingTeacher = maestras.find((m) => {
      const mGrados = getMaestraGrados(m);
      return isInicial
        ? mGrados.some((g) => isInicialNivel(g))
        : mGrados.includes(grado);
    });

    if (matchingTeacher) {
      if (isInicial) checkedInicial = true;
      continue;
    }

    if (isInicial) {
      const inicialCount = INICIAL_NIVELES.reduce(
        (sum, lvl) => sum + (studentCountByGrade.get(lvl) ?? 0),
        0
      );
      const inicialTeacherName =
        INICIAL_NIVELES.map((lvl) => boletaTeacherByGrade.get(lvl)).find(Boolean) ??
        '';
      if (inicialTeacherName || inicialCount > 0) {
        boletaTeachersWithoutAccount.push({
          grado: '1er Nivel',
          docenteNombre: inicialTeacherName || 'Maestra de Educación Inicial',
          studentCount: inicialCount,
        });
      }
      checkedInicial = true;
    } else {
      const stCount = studentCountByGrade.get(grado) ?? 0;
      const teacherName = boletaTeacherByGrade.get(grado) ?? '';
      if (teacherName || stCount > 0) {
        boletaTeachersWithoutAccount.push({
          grado,
          docenteNombre: teacherName || `Docente de ${grado}`,
          studentCount: stCount,
        });
      }
    }
  }

  const hasIssues =
    maestrasWithoutUser.length > 0 ||
    maestrasWithDuplicateOrReservedUser.length > 0 ||
    inactiveMaestras.length > 0 ||
    inicialMissingAllLevels.length > 0 ||
    boletaTeachersWithoutAccount.length > 0;

  return {
    totalMaestras: maestras.length,
    validActiveCount,
    maestrasWithoutUser,
    maestrasWithDuplicateOrReservedUser,
    inactiveMaestras,
    inicialMissingAllLevels,
    boletaTeachersWithoutAccount,
    hasIssues,
  };
}

export function normalizeExistingMaestrasSafe(
  maestras: Maestra[],
  activeAdminUsername?: string
): Maestra[] {
  const used = new Set<string>(RESERVED_ADMIN_USERNAMES);
  const activeNorm = normalizeTeacherUsername(activeAdminUsername ?? '');
  if (activeNorm) used.add(activeNorm);
  const result: Maestra[] = [];

  for (const m of maestras) {
    const rawNorm = normalizeTeacherUsername(m.usuario ?? '');
    let finalUser = rawNorm;
    if (!finalUser || used.has(finalUser)) {
      finalUser = suggestUniqueTeacherUsername(
        m.nombre,
        m.grado,
        result,
        m.id,
        activeAdminUsername
      );
    }
    used.add(finalUser);

    const normalizedGrados = parseGradosField(m.grados, m.grado);
    result.push({
      ...m,
      nombre: m.nombre.trim() || `Docente de ${m.grado}`,
      usuario: finalUser,
      grados: normalizedGrados,
    });
  }

  return result.sort(compareMaestrasByGrado);
}

export function reconcileAndRepairMaestras(
  maestras: Maestra[],
  boletas: BoletaInforme[],
  estudiantes: Estudiante[],
  activeAdminUsername?: string
): {
  maestras: Maestra[];
  repairedUsersCount: number;
  activatedCount: number;
  createdFromBoletasCount: number;
  touchedMaestras: Maestra[];
} {
  const now = new Date().toISOString();
  const used = new Set<string>(RESERVED_ADMIN_USERNAMES);
  const activeNorm = normalizeTeacherUsername(activeAdminUsername ?? '');
  if (activeNorm) used.add(activeNorm);
  const nextList: Maestra[] = [];
  const touchedIds = new Set<string>();

  let repairedUsersCount = 0;
  let activatedCount = 0;
  let createdFromBoletasCount = 0;

  for (const m of maestras) {
    const currentNorm = normalizeTeacherUsername(m.usuario ?? '');
    let nextUser = currentNorm;
    let changed = false;

    if (!nextUser || used.has(nextUser)) {
      nextUser = suggestUniqueTeacherUsername(
        m.nombre,
        m.grado,
        nextList,
        m.id,
        activeAdminUsername
      );
      repairedUsersCount += 1;
      changed = true;
    } else if (nextUser !== m.usuario) {
      repairedUsersCount += 1;
      changed = true;
    }
    used.add(nextUser);

    const nextGrados = parseGradosField(m.grados, m.grado);
    const gradosChanged =
      !m.grados ||
      m.grados.length !== nextGrados.length ||
      nextGrados.some((g, i) => m.grados?.[i] !== g);
    if (gradosChanged) {
      changed = true;
    }

    if (!m.activa) {
      activatedCount += 1;
      changed = true;
    }

    const updated: Maestra = {
      ...m,
      nombre: m.nombre.trim() || `Docente de ${m.grado}`,
      usuario: nextUser,
      grados: nextGrados,
      activa: true,
    };
    nextList.push(updated);
    if (changed) {
      touchedIds.add(updated.id);
    }
  }

  const auditAfterNormalize = auditTeacherAccounts(
    nextList,
    boletas,
    estudiantes,
    activeAdminUsername
  );
  for (const missing of auditAfterNormalize.boletaTeachersWithoutAccount) {
    const isInicial = isInicialNivel(missing.grado);
    const createdUser = suggestUniqueTeacherUsername(
      missing.docenteNombre,
      missing.grado,
      nextList,
      undefined,
      activeAdminUsername
    );
    used.add(createdUser);
    const created: Maestra = {
      id: `maestra_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      nombre: missing.docenteNombre,
      grado: isInicial ? '1er Nivel' : missing.grado,
      grados: isInicial ? [...INICIAL_NIVELES] : [missing.grado],
      usuario: createdUser,
      activa: true,
      createdAt: now,
    };
    nextList.push(created);
    touchedIds.add(created.id);
    createdFromBoletasCount += 1;
  }

  const sorted = nextList.sort(compareMaestrasByGrado);
  const touchedMaestras = sorted.filter((m) => touchedIds.has(m.id));

  return {
    maestras: sorted,
    repairedUsersCount,
    activatedCount,
    createdFromBoletasCount,
    touchedMaestras,
  };
}
