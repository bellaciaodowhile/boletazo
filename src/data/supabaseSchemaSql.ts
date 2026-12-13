export const SUPABASE_MIGRATION_GRADOS_SQL = `-- Actualiza los grados/niveles permitidos en las tablas existentes de Supabase
ALTER TABLE public.maestras DROP CONSTRAINT IF EXISTS maestras_grado_check;
ALTER TABLE public.maestras ADD CONSTRAINT maestras_grado_check
  CHECK (grado IN ('1er Nivel', '2do Nivel', '3er Nivel', '1er Grado', '2do Grado', '3er Grado', '4to Grado', '5to Grado', '6to Grado'));

ALTER TABLE public.estudiantes DROP CONSTRAINT IF EXISTS estudiantes_grado_check;
ALTER TABLE public.estudiantes ADD CONSTRAINT estudiantes_grado_check
  CHECK (grado IN ('1er Nivel', '2do Nivel', '3er Nivel', '1er Grado', '2do Grado', '3er Grado', '4to Grado', '5to Grado', '6to Grado'));

ALTER TABLE public.boletas_indicadores DROP CONSTRAINT IF EXISTS boletas_indicadores_grado_check;
ALTER TABLE public.boletas_indicadores ADD CONSTRAINT boletas_indicadores_grado_check
  CHECK (grado IN ('1er Nivel', '2do Nivel', '3er Nivel', '1er Grado', '2do Grado', '3er Grado', '4to Grado', '5to Grado', '6to Grado'));`;

export const SUPABASE_MIGRATION_ADMIN_USER_SQL = `-- Agrega la columna usuario_admin a configuracion_plantel para almacenar el usuario del Administrador
ALTER TABLE public.configuracion_plantel
  ADD COLUMN IF NOT EXISTS usuario_admin TEXT NOT NULL DEFAULT 'admin';`;

export const SUPABASE_INSTRUMENTOS_SQL = `-- Tabla para Instrumentos de Evaluación por Grado (Modo Beta)
CREATE TABLE IF NOT EXISTS public.instrumentos_evaluacion (
  id TEXT PRIMARY KEY,
  grado TEXT NOT NULL CHECK (grado IN ('1er Nivel', '2do Nivel', '3er Nivel', '1er Grado', '2do Grado', '3er Grado', '4to Grado', '5to Grado', '6to Grado')),
  titulo TEXT NOT NULL,
  tipo TEXT NOT NULL DEFAULT 'Escala de Estimación',
  area_aprendizaje TEXT NOT NULL DEFAULT '',
  proyecto_aprendizaje TEXT NOT NULL DEFAULT '',
  lapso TEXT NOT NULL DEFAULT '',
  fecha_aplicacion TEXT NOT NULL DEFAULT '',
  escalas JSONB NOT NULL DEFAULT '[]'::jsonb,
  criterios JSONB NOT NULL DEFAULT '[]'::jsonb,
  observaciones TEXT NOT NULL DEFAULT '',
  evaluaciones JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_instrumentos_grado ON public.instrumentos_evaluacion (grado);

ALTER TABLE public.instrumentos_evaluacion ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "prueba_instrumentos_all" ON public.instrumentos_evaluacion;
CREATE POLICY "prueba_instrumentos_all" ON public.instrumentos_evaluacion
  FOR ALL USING (true) WITH CHECK (true);`;

export const SUPABASE_MIGRATION_LAPSOS_HISTORIAL_SQL = `-- ============================================================================
-- Migración segura (NO elimina ni altera datos existentes)
-- Crea únicamente las nuevas tablas para Lapsos (1-3) e Historial por Período Escolar.
-- ============================================================================

-- 7. Control de períodos escolares y lapsos (1er, 2do y 3er Lapso)
CREATE TABLE IF NOT EXISTS public.periodos_lapsos (
  id TEXT PRIMARY KEY DEFAULT 'control_actual',
  periodo_escolar_actual TEXT NOT NULL DEFAULT '2025-2026',
  lapso_activo INTEGER NOT NULL DEFAULT 1 CHECK (lapso_activo IN (1, 2, 3)),
  estados_lapsos JSONB NOT NULL DEFAULT '{}'::jsonb,
  lapsos_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Boletas separadas por período escolar y lapso (1, 2 o 3)
CREATE TABLE IF NOT EXISTS public.boletas_lapsos (
  id TEXT PRIMARY KEY,
  periodo_escolar TEXT NOT NULL,
  lapso INTEGER NOT NULL CHECK (lapso IN (1, 2, 3)),
  estudiante_id TEXT NOT NULL,
  grado TEXT NOT NULL CHECK (grado IN ('1er Nivel', '2do Nivel', '3er Nivel', '1er Grado', '2do Grado', '3er Grado', '4to Grado', '5to Grado', '6to Grado')),
  titulo TEXT NOT NULL DEFAULT 'INFORME PEDAGÓGICO – EDUCACIÓN PRIMARIA',
  docente_nombre TEXT NOT NULL DEFAULT '',
  fecha_entrega TEXT NOT NULL DEFAULT '',
  proyecto_aprendizaje TEXT NOT NULL DEFAULT '',
  indicadores JSONB NOT NULL DEFAULT '[]'::jsonb,
  recomendaciones TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (periodo_escolar, lapso, estudiante_id)
);

CREATE INDEX IF NOT EXISTS idx_boletas_lapsos_lookup
  ON public.boletas_lapsos (periodo_escolar, lapso, grado);

-- 9. Copias de seguridad e historial completo por período escolar
CREATE TABLE IF NOT EXISTS public.historial_periodos (
  id TEXT PRIMARY KEY,
  periodo_escolar TEXT NOT NULL,
  creado_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  creado_por_nombre TEXT NOT NULL DEFAULT '',
  creado_por_usuario TEXT NOT NULL DEFAULT '',
  nota TEXT NOT NULL DEFAULT '',
  snapshot JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_historial_periodos_escolar
  ON public.historial_periodos (periodo_escolar, creado_at DESC);

ALTER TABLE public.periodos_lapsos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boletas_lapsos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historial_periodos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "prueba_periodos_lapsos_all" ON public.periodos_lapsos;
CREATE POLICY "prueba_periodos_lapsos_all" ON public.periodos_lapsos
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "prueba_boletas_lapsos_all" ON public.boletas_lapsos;
CREATE POLICY "prueba_boletas_lapsos_all" ON public.boletas_lapsos
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "prueba_historial_periodos_all" ON public.historial_periodos;
CREATE POLICY "prueba_historial_periodos_all" ON public.historial_periodos
  FOR ALL USING (true) WITH CHECK (true);`;

export const SUPABASE_SCHEMA_SQL = `-- ============================================================================
-- Script SQL inicial para Supabase — Gestión de Boletas y Plantillas FPDF
-- Ejecuta este script en el SQL Editor de tu proyecto Supabase.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Configuración general del plantel (Directora compartida por todas las boletas)
CREATE TABLE IF NOT EXISTS public.configuracion_plantel (
  id TEXT PRIMARY KEY DEFAULT 'plantel_principal',
  nombre_plantel TEXT NOT NULL DEFAULT 'U. E. P. ADVENTISTA VENEZUELA',
  codigo_plantel TEXT NOT NULL DEFAULT 'PD-00130705',
  nombre_directora TEXT NOT NULL DEFAULT 'Prof. Lcda. Lucibell Medina',
  cargo_directora TEXT NOT NULL DEFAULT 'Directora',
  anio_escolar TEXT NOT NULL DEFAULT '1er LAPSO, AÑO ESCOLAR 2025-2026',
  usuario_admin TEXT NOT NULL DEFAULT 'admin',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.configuracion_plantel
  ADD COLUMN IF NOT EXISTS codigo_plantel TEXT NOT NULL DEFAULT 'PD-00130705';
ALTER TABLE public.configuracion_plantel
  ADD COLUMN IF NOT EXISTS usuario_admin TEXT NOT NULL DEFAULT 'admin';

-- 2. Maestras por grado / nivel
CREATE TABLE IF NOT EXISTS public.maestras (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  grado TEXT NOT NULL CHECK (grado IN ('1er Nivel', '2do Nivel', '3er Nivel', '1er Grado', '2do Grado', '3er Grado', '4to Grado', '5to Grado', '6to Grado')),
  grados JSONB,
  usuario TEXT NOT NULL UNIQUE,
  activa BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.maestras
  ADD COLUMN IF NOT EXISTS grados JSONB;
ALTER TABLE public.maestras DROP CONSTRAINT IF EXISTS maestras_grado_check;
ALTER TABLE public.maestras ADD CONSTRAINT maestras_grado_check
  CHECK (grado IN ('1er Nivel', '2do Nivel', '3er Nivel', '1er Grado', '2do Grado', '3er Grado', '4to Grado', '5to Grado', '6to Grado'));

-- 3. Estudiantes (aislados por grado / nivel)
CREATE TABLE IF NOT EXISTS public.estudiantes (
  id TEXT PRIMARY KEY,
  grado TEXT NOT NULL CHECK (grado IN ('1er Nivel', '2do Nivel', '3er Nivel', '1er Grado', '2do Grado', '3er Grado', '4to Grado', '5to Grado', '6to Grado')),
  tipo_cedula TEXT NOT NULL DEFAULT 'C.E.',
  cedula_escolar TEXT NOT NULL DEFAULT '',
  seccion TEXT NOT NULL DEFAULT 'A',
  sexo TEXT NOT NULL DEFAULT '',
  edad INTEGER,
  nombres TEXT NOT NULL,
  apellidos TEXT NOT NULL,
  lugar_nacimiento TEXT NOT NULL DEFAULT '',
  fecha_nacimiento TEXT NOT NULL DEFAULT '',
  representante TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.estudiantes
  ADD COLUMN IF NOT EXISTS tipo_cedula TEXT NOT NULL DEFAULT 'C.E.';
ALTER TABLE public.estudiantes
  ADD COLUMN IF NOT EXISTS cedula_escolar TEXT NOT NULL DEFAULT '';
ALTER TABLE public.estudiantes
  ADD COLUMN IF NOT EXISTS seccion TEXT NOT NULL DEFAULT 'A';
ALTER TABLE public.estudiantes
  ADD COLUMN IF NOT EXISTS sexo TEXT NOT NULL DEFAULT '';
ALTER TABLE public.estudiantes
  ADD COLUMN IF NOT EXISTS edad INTEGER;
ALTER TABLE public.estudiantes DROP CONSTRAINT IF EXISTS estudiantes_grado_check;
ALTER TABLE public.estudiantes ADD CONSTRAINT estudiantes_grado_check
  CHECK (grado IN ('1er Nivel', '2do Nivel', '3er Nivel', '1er Grado', '2do Grado', '3er Grado', '4to Grado', '5to Grado', '6to Grado'));

CREATE INDEX IF NOT EXISTS idx_estudiantes_grado ON public.estudiantes (grado);

-- 4. Boletas e indicadores pedagógicos por estudiante
CREATE TABLE IF NOT EXISTS public.boletas_indicadores (
  id TEXT PRIMARY KEY,
  estudiante_id TEXT NOT NULL REFERENCES public.estudiantes(id) ON DELETE CASCADE,
  grado TEXT NOT NULL CHECK (grado IN ('1er Nivel', '2do Nivel', '3er Nivel', '1er Grado', '2do Grado', '3er Grado', '4to Grado', '5to Grado', '6to Grado')),
  titulo TEXT NOT NULL DEFAULT 'INFORME PEDAGÓGICO – EDUCACIÓN PRIMARIA',
  docente_nombre TEXT NOT NULL DEFAULT '',
  fecha_entrega TEXT NOT NULL DEFAULT '',
  proyecto_aprendizaje TEXT NOT NULL DEFAULT '',
  indicadores JSONB NOT NULL DEFAULT '[]'::jsonb,
  recomendaciones TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (estudiante_id)
);

ALTER TABLE public.boletas_indicadores DROP CONSTRAINT IF EXISTS boletas_indicadores_grado_check;
ALTER TABLE public.boletas_indicadores ADD CONSTRAINT boletas_indicadores_grado_check
  CHECK (grado IN ('1er Nivel', '2do Nivel', '3er Nivel', '1er Grado', '2do Grado', '3er Grado', '4to Grado', '5to Grado', '6to Grado'));

CREATE INDEX IF NOT EXISTS idx_boletas_grado ON public.boletas_indicadores (grado);

-- 5. Plantillas FPDF diseñadas por el Administrador
CREATE TABLE IF NOT EXISTS public.plantillas_fpdf (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  documento JSONB NOT NULL,
  es_activa BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Instrumentos de evaluación por grado (Escala de estimación, lista de cotejo, rúbrica)
CREATE TABLE IF NOT EXISTS public.instrumentos_evaluacion (
  id TEXT PRIMARY KEY,
  grado TEXT NOT NULL CHECK (grado IN ('1er Nivel', '2do Nivel', '3er Nivel', '1er Grado', '2do Grado', '3er Grado', '4to Grado', '5to Grado', '6to Grado')),
  titulo TEXT NOT NULL,
  tipo TEXT NOT NULL DEFAULT 'Escala de Estimación',
  area_aprendizaje TEXT NOT NULL DEFAULT '',
  proyecto_aprendizaje TEXT NOT NULL DEFAULT '',
  lapso TEXT NOT NULL DEFAULT '',
  fecha_aplicacion TEXT NOT NULL DEFAULT '',
  escalas JSONB NOT NULL DEFAULT '[]'::jsonb,
  criterios JSONB NOT NULL DEFAULT '[]'::jsonb,
  observaciones TEXT NOT NULL DEFAULT '',
  evaluaciones JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_instrumentos_grado ON public.instrumentos_evaluacion (grado);

-- ============================================================================
-- Seguridad a nivel de fila (Row Level Security - RLS)
-- ============================================================================

ALTER TABLE public.configuracion_plantel ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maestras ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.estudiantes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boletas_indicadores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plantillas_fpdf ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.instrumentos_evaluacion ENABLE ROW LEVEL SECURITY;

-- POLÍTICAS DE PRUEBA RÁPIDA (permite operar desde el cliente con Anon Key
-- mientras pruebas el aislamiento por rol/grado en la aplicación).
-- En producción con Supabase Auth, sustituye estas políticas por reglas basadas en auth.jwt().

DROP POLICY IF EXISTS "prueba_config_all" ON public.configuracion_plantel;
CREATE POLICY "prueba_config_all" ON public.configuracion_plantel
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "prueba_maestras_all" ON public.maestras;
CREATE POLICY "prueba_maestras_all" ON public.maestras
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "prueba_estudiantes_all" ON public.estudiantes;
CREATE POLICY "prueba_estudiantes_all" ON public.estudiantes
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "prueba_boletas_all" ON public.boletas_indicadores;
CREATE POLICY "prueba_boletas_all" ON public.boletas_indicadores
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "prueba_plantillas_all" ON public.plantillas_fpdf;
CREATE POLICY "prueba_plantillas_all" ON public.plantillas_fpdf
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "prueba_instrumentos_all" ON public.instrumentos_evaluacion;
CREATE POLICY "prueba_instrumentos_all" ON public.instrumentos_evaluacion
  FOR ALL USING (true) WITH CHECK (true);

-- 7. Control de períodos escolares y lapsos (1er, 2do y 3er Lapso)
CREATE TABLE IF NOT EXISTS public.periodos_lapsos (
  id TEXT PRIMARY KEY DEFAULT 'control_actual',
  periodo_escolar_actual TEXT NOT NULL DEFAULT '2025-2026',
  lapso_activo INTEGER NOT NULL DEFAULT 1 CHECK (lapso_activo IN (1, 2, 3)),
  estados_lapsos JSONB NOT NULL DEFAULT '{}'::jsonb,
  lapsos_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Boletas separadas por período escolar y lapso (1, 2 o 3)
CREATE TABLE IF NOT EXISTS public.boletas_lapsos (
  id TEXT PRIMARY KEY,
  periodo_escolar TEXT NOT NULL,
  lapso INTEGER NOT NULL CHECK (lapso IN (1, 2, 3)),
  estudiante_id TEXT NOT NULL,
  grado TEXT NOT NULL CHECK (grado IN ('1er Nivel', '2do Nivel', '3er Nivel', '1er Grado', '2do Grado', '3er Grado', '4to Grado', '5to Grado', '6to Grado')),
  titulo TEXT NOT NULL DEFAULT 'INFORME PEDAGÓGICO – EDUCACIÓN PRIMARIA',
  docente_nombre TEXT NOT NULL DEFAULT '',
  fecha_entrega TEXT NOT NULL DEFAULT '',
  proyecto_aprendizaje TEXT NOT NULL DEFAULT '',
  indicadores JSONB NOT NULL DEFAULT '[]'::jsonb,
  recomendaciones TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (periodo_escolar, lapso, estudiante_id)
);

CREATE INDEX IF NOT EXISTS idx_boletas_lapsos_lookup
  ON public.boletas_lapsos (periodo_escolar, lapso, grado);

-- 9. Copias de seguridad e historial completo por período escolar
CREATE TABLE IF NOT EXISTS public.historial_periodos (
  id TEXT PRIMARY KEY,
  periodo_escolar TEXT NOT NULL,
  creado_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  creado_por_nombre TEXT NOT NULL DEFAULT '',
  creado_por_usuario TEXT NOT NULL DEFAULT '',
  nota TEXT NOT NULL DEFAULT '',
  snapshot JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_historial_periodos_escolar
  ON public.historial_periodos (periodo_escolar, creado_at DESC);

ALTER TABLE public.periodos_lapsos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boletas_lapsos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historial_periodos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "prueba_periodos_lapsos_all" ON public.periodos_lapsos;
CREATE POLICY "prueba_periodos_lapsos_all" ON public.periodos_lapsos
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "prueba_boletas_lapsos_all" ON public.boletas_lapsos;
CREATE POLICY "prueba_boletas_lapsos_all" ON public.boletas_lapsos
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "prueba_historial_periodos_all" ON public.historial_periodos;
CREATE POLICY "prueba_historial_periodos_all" ON public.historial_periodos
  FOR ALL USING (true) WITH CHECK (true);

-- ============================================================================
-- EJEMPLO DE POLÍTICA ESTRICTA PARA PRODUCCIÓN CON SUPABASE AUTH (comentada)
-- ============================================================================
-- Supone que el perfil JWT incluye app_metadata.role ('admin' o 'teacher')
-- y app_metadata.grado ('1er Grado', '2do Grado', '3er Grado'):
--
-- CREATE POLICY "aislamiento_grado_estudiantes" ON public.estudiantes
--   FOR ALL
--   USING (
--     (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
--     OR grado = (auth.jwt() -> 'app_metadata' ->> 'grado')
--   )
--   WITH CHECK (
--     (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
--     OR grado = (auth.jwt() -> 'app_metadata' ->> 'grado')
--   );
`;
