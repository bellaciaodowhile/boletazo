# Boletazo — Gestión de Boletas, Indicadores y Plantillas Escolares

**Boletazo** es una aplicación web diseñada para instituciones educativas de **Educación Inicial (1er a 3er Nivel)** y **Educación Primaria (1er a 6to Grado)**. Permite administrar alumnos, configurar el banco de indicadores por grado, evaluar boletas pedagógicas por literales (`Iniciado`, `En proceso`, `Alcanzado`, `Destacado`), personalizar visualmente la plantilla en tamaño **Carta / Oficio / A4**, exportar **PDF individuales o en lote (PDF combinado / ZIP)**, generar código **PHP FPDF** y sincronizar toda la información en tiempo real con **Supabase PostgreSQL**.

---

## Características principales

- **Control de acceso por roles:**
  - **Administrador (`admin` editable desde BD):** acceso completo a todos los grados, gestión de la Dirección General del plantel, edición y verificación del usuario administrador, creación y auditoría de cuentas de maestras, banco de indicadores multi-grado, importación masiva de nóminas PDF, instrumentos de evaluación (Beta), editor visual de plantillas FPDF y configuración de Supabase.
  - **Maestra:** acceso aislado estrictamente a su grado asignado (o a los 3 niveles de Educación Inicial en caso de docente compartida), evaluación de indicadores por estudiante, edición de sus datos docentes, encabezado/proyecto del grado y descarga individual o masiva de sus boletas.
- **Banco de indicadores por grado sin duplicados:** alta en uno o varios grados a la vez, detección automática de indicadores duplicados en el mismo grado, reordenamiento por arrastrar y soltar o flechas, edición explícita con confirmación de guardado y sincronización automática con todas las boletas del grado.
- **Previsualización y exportación PDF en el cliente:**
  - Descarga individual en PDF de la boleta activa.
  - **Descarga en lote** por grado específico o de todos los grados visibles (PDF único multipágina o archivo `.zip` organizado por alumno/grado).
  - Generador de script **PHP FPDF** listo para servidor a partir de la plantilla visual.
- **Importación de nóminas PDF (SAPCE / listados escolares):** lectura automática de cédulas escolares, nombres, apellidos, grado, sección, sexo, edad, fecha/lugar de nacimiento y representante mediante `pdfjs-dist`, con detección de duplicados y creación/reconciliación de maestras.
- **Persistencia híbrida (`localStorage` + Supabase):** funciona sin conexión con respaldo local y se sincroniza automáticamente con **Supabase PostgreSQL** al configurar `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
- **Enrutamiento SPA completo:** todas las vistas, secciones, grados, fichas de estudiantes y paneles cuentan con URL propia y soporte de navegación atrás/adelante y recarga directa en **Vercel**.

---

## Rutas de la aplicación

La aplicación utiliza **React Router** (`BrowserRouter`) con protección por autenticación, control de rol y persistencia de sesión en `sessionStorage` para soportar recargas directas en cualquier ruta.

| Ruta | Descripción | Acceso |
| --- | --- | --- |
| `/` | Redirige automáticamente a `/login` o `/boletas` según sesión | Público |
| `/login` | Pantalla de inicio de sesión con vista previa de video | Público |
| `/boletas` | Panel principal de **Estudiantes y Boletas** | Administrador / Maestra |
| `/boletas/grado/:gradoSlug` | Boletas filtradas por grado (ej. `/boletas/grado/1er-grado`, `/boletas/grado/2do-nivel`) | Administrador / Maestra |
| `/boletas/estudiante/:studentId` | Vista directa de la boleta de un estudiante específico | Administrador / Maestra |
| `/boletas/encabezado` | Panel de **Encabezado, proyecto y fecha de entrega** | Administrador / Maestra |
| `/boletas/mi-perfil` | Panel **Mis datos de maestra** | Solo Maestra |
| `/indicadores` | Banco de **Indicadores** del grado activo | Administrador / Maestra |
| `/indicadores/:gradoSlug` | Banco de indicadores de un grado (ej. `/indicadores/3er-grado`) | Administrador / Maestra |
| `/directora-maestras` | Dirección General, usuario Administrador y cuentas de Maestras | Solo Administrador |
| `/importar-pdfs` | Importador masivo de nóminas escolares en PDF | Solo Administrador |
| `/instrumentos` | Gestión de **Instrumentos de Evaluación (Beta)** | Solo Administrador |
| `/plantilla` | **Editor visual de Plantilla FPDF** (alias `/editor` redirige aquí) | Solo Administrador |
| `/supabase` | Configuración, migración SQL y sincronización con **Supabase** | Solo Administrador |
| `*` | Vista **404 — Ruta no encontrada** con botón de regreso | Autenticado |

> **Slugs válidos de grado (`:gradoSlug`):**
> `1er-nivel`, `2do-nivel`, `3er-nivel`, `1er-grado`, `2do-grado`, `3er-grado`, `4to-grado`, `5to-grado`, `6to-grado`.

---

## Stack tecnológico

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4
- **Enrutamiento:** React Router DOM v7
- **Base de datos remota:** Supabase (`@supabase/supabase-js`)
- **PDF y exportación:** `jspdf`, `pdfjs-dist`, `jszip`
- **Iconografía:** `lucide-react`

---

## Estructura del proyecto

```text
├── index.html                  # Documento HTML principal y metadatos OG de Boletazo
├── vercel.json                 # Configuración de despliegue, rewrites SPA y headers para Vercel
├── vite.config.ts              # Configuración de Vite, Tailwind y copia de assets
├── package.json                # Scripts y dependencias
├── .env.example                # Plantilla de variables de entorno
└── src/
    ├── main.tsx                # Punto de entrada con BrowserRouter
    ├── App.tsx                 # Orquestador de rutas, sesión, estado escolar y Supabase
    ├── routes.ts               # Definición tipada de rutas, slugs, guards y títulos
    ├── index.css               # Estilos globales con Tailwind CSS
    ├── components/
    │   ├── AuthGate.tsx        # Inicio de sesión y previsualización de video
    │   ├── HeaderBar.tsx       # Barra superior con buscador global de estudiantes
    │   ├── AppSidebar.tsx      # Menú lateral retráctil en escritorio y drawer en móvil
    │   ├── SchoolBoletasView.tsx # Gestión de boletas, estudiantes, indicadores, descarga en lote y plantel
    │   ├── BoletaPreviewSheet.tsx # Vista previa en hoja real Carta / Oficio / A4
    │   ├── AdminPdfImportView.tsx # Importador de nóminas PDF por lotes
    │   ├── AdminInstrumentosBetaView.tsx # Instrumentos de evaluación por grado
    │   ├── CanvasWorkspace.tsx # Lienzo drag-and-drop del editor FPDF
    │   ├── FormatToolbar.tsx   # Barra de formato de plantilla
    │   ├── InspectorSidebar.tsx # Inspector de propiedades y campos dinámicos
    │   ├── SupabaseConfigView.tsx # Panel SQL, diagnóstico y sincronización Supabase
    │   ├── TemplatesModal.tsx  # Galería de plantillas guardadas e iniciales
    │   ├── PhpExportModal.tsx  # Exportador de script PHP FPDF
    │   ├── ClearDatabaseModal.tsx # Vaciado controlado de base de datos
    │   ├── AutoGrowTextarea.tsx # Textareas autoajustables sin saltos de línea no deseados
    │   ├── GlobalStudentSearch.tsx # Buscador instantáneo de estudiantes
    │   └── IndicadorVinetaIcon.tsx # Selector visual de viñetas (square, check, point, rombo)
    ├── data/
    │   ├── seedSchoolData.ts   # Datos iniciales del plantel, maestras y boletas de ejemplo
    │   ├── starterTemplates.ts # Plantilla base de boleta en Carta / Oficio / A4
    │   └── supabaseSchemaSql.ts # Esquema SQL completo y migraciones para Supabase
    ├── services/
    │   └── supabaseService.ts  # Cliente Supabase, lectura, guardado estricto y lotes
    ├── types/
    │   ├── school.ts           # Tipos de dominio escolar (Grados, Estudiantes, Boletas, Maestras)
    │   └── template.ts         # Tipos del modelo de plantilla FPDF
    └── utils/
        ├── boletaMapper.ts     # Mapeo de campos dinámicos {{...}} sobre la boleta
        ├── clientPdfRenderer.ts # Generador PDF individual, combinado y ZIP en cliente
        ├── fpdfGenerator.ts    # Generador de código PHP FPDF
        ├── instrumentoPdfRenderer.ts # Exportador PDF de instrumentos de evaluación
        ├── paperSizes.ts       # Dimensiones Carta, Oficio, A4 y reparación de tablas
        ├── pdfRosterParser.ts  # Extractor de texto y nóminas desde archivos PDF
        ├── sapceCoreParser.ts  # Analizador estructurado de actas/nóminas SAPCE
        ├── teacherAccounts.ts  # Normalización, validación y auditoría de usuarios
        └── templateStorage.ts  # Almacenamiento local de plantillas JSON
```

---

## Variables de entorno y Supabase

Crea un archivo `.env` en la raíz del proyecto (puedes partir de `.env.example`):

```env
VITE_SUPABASE_URL="https://TU-PROYECTO.supabase.co"
VITE_SUPABASE_ANON_KEY="TU_SUPABASE_ANON_KEY"
```

### Configuración de la base de datos en Supabase

1. Crea un proyecto nuevo en [Supabase](https://supabase.com/).
2. Abre el **SQL Editor** de tu proyecto y ejecuta el script SQL disponible dentro de la propia aplicación en la ruta `/supabase` (o en `src/data/supabaseSchemaSql.ts`), el cual crea y configura:
   - `configuracion_plantel` (incluye `usuario_admin`, `nombre_plantel`, `codigo_plantel`, directora y año escolar)
   - `maestras` (con soporte multi-grado mediante `grados JSONB`)
   - `estudiantes` (con cédula escolar, sección, sexo, edad y representante)
   - `boletas_indicadores` (evaluación de indicadores por estudiante)
   - `plantillas_fpdf` (plantilla activa en formato JSON)
   - `instrumentos_evaluacion` (escalas de estimación, listas de cotejo y rúbricas)
3. Copia tu **Project URL** y **Anon Public Key** a las variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (o cárgalas desde la vista `/supabase` en el navegador).

---

## Instalación y desarrollo local

Requisitos previos: **Node.js 20+** y **npm** (o **Bun**).

```bash
# 1. Instalar dependencias
npm install

# 2. Iniciar servidor de desarrollo en http://localhost:3000
npm run dev

# 3. Verificar tipos de TypeScript
npm run lint

# 4. Generar build de producción en dist/
npm run build

# 5. Previsualizar build de producción localmente
npm run preview
```

---

## Despliegue en Vercel

El repositorio incluye un archivo **`vercel.json`** listo para producción que configura:

- **Framework:** `vite` (`buildCommand: "npm run build"`, `outputDirectory: "dist"`).
- **SPA Rewrites:** redirige cualquier ruta (`/login`, `/boletas`, `/boletas/estudiante/...`, `/indicadores/...`, `/plantilla`, `/supabase`, etc.) hacia `/index.html` para evitar errores `404 NOT_FOUND` de Vercel al recargar o abrir enlaces directos.
- **Headers optimizados:**
  - `Content-Type: application/javascript; charset=utf-8` para el worker `.mjs` de `pdfjs-dist`.
  - Caché inmutable para los paquetes en `/assets/*`.
  - Cabeceras `X-Content-Type-Options: nosniff` y `Referrer-Policy: strict-origin-when-cross-origin`.

### Opción 1: Desde el panel web de Vercel

1. Sube este proyecto a un repositorio en **GitHub**, **GitLab** o **Bitbucket**.
2. Ingresa a [Vercel](https://vercel.com/) → **Add New Project** e importa el repositorio.
3. Verifica que Vercel detecte `Vite` automáticamente (el `vercel.json` ya define `buildCommand` y `outputDirectory: dist`).
4. En **Environment Variables**, agrega:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Haz clic en **Deploy**.

### Opción 2: Con Vercel CLI

```bash
# Instalar Vercel CLI globalmente (si aún no está instalada)
npm i -g vercel

# Desplegar en preview o producción
vercel --prod
```

---

## Credenciales iniciales de prueba

- **Administrador por defecto:** usuario `admin` (puede cambiarse en cualquier momento desde **Directora y Maestras** → **Dirección General del Plantel** en `/directora-maestras` y verificarse contra la columna `usuario_admin` de Supabase).
- **Maestras:** los usuarios creados o importados en la sección **Directora y Maestras** (`/directora-maestras`).
