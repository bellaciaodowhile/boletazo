export type ChangelogCategory =
  | 'Plantilla y PDF'
  | 'Indicadores'
  | 'Extraacadémicas'
  | 'Perfiles y Seguridad'
  | 'Importación y Datos'
  | 'Interfaz';

export interface ChangelogEntry {
  id: string;
  version: string;
  stageNumber: string;
  order: number;
  title: string;
  periodLabel: string;
  category: ChangelogCategory;
  summary: string;
  highlights: string[];
}

export const CHANGELOG_CATEGORIES: Array<'Todas' | ChangelogCategory> = [
  'Todas',
  'Plantilla y PDF',
  'Indicadores',
  'Extraacadémicas',
  'Perfiles y Seguridad',
  'Importación y Datos',
  'Interfaz',
];

export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    id: 'stage-01',
    version: 'v0.1',
    stageNumber: '01',
    order: 1,
    title: 'Fundación de Boletazo y editor visual de plantillas FPDF',
    periodLabel: 'Creación inicial',
    category: 'Plantilla y PDF',
    summary:
      'Construcción del núcleo de diseño visual milimetrado para crear boletas escolares fieles a la impresión oficial.',
    highlights: [
      'Lienzo milimetrado con soporte para tamaños A4, Carta, Oficio y dimensiones personalizadas, en orientación vertical u horizontal y con márgenes ajustables.',
      'Herramientas para insertar textos, campos dinámicos ({{nombre_completo}}, {{grado}}, {{representante}}, {{proyecto_aprendizaje}}, etc.), tablas, líneas, rectángulos e imágenes institucionales.',
      'Panel inspector lateral para ajustar tipografía, colores, bordes y rellenos, junto con historial de deshacer/rehacer y vista previa con datos de ejemplo.',
      'Exportación e importación de plantillas en formato JSON y generador de código PHP/FPDF.',
    ],
  },
  {
    id: 'stage-02',
    version: 'v0.2',
    stageNumber: '02',
    order: 2,
    title: 'Gestión escolar por grados, boletas PDF y conexión con Supabase',
    periodLabel: 'Base escolar y nube',
    category: 'Importación y Datos',
    summary:
      'Incorporación del manejo completo de alumnos, boletas evaluativas, generación de PDF en el navegador y persistencia remota.',
    highlights: [
      'Módulos de Estudiantes y Boletas, Encabezado y proyecto (plantel, directora, código de plantel, año escolar y fecha de entrega) y banco de Indicadores por grado.',
      'Generación de boletas PDF directamente en el navegador mediante jsPDF y descarga masiva por grado o sección en archivo ZIP.',
      'Integración con Supabase para sincronizar plantel, maestras, estudiantes, boletas, plantilla activa y respaldo completo mediante esquema SQL configurable.',
      'Modal de vaciado controlado de base de datos y avisos de estado al guardar cambios locales y remotos.',
    ],
  },
  {
    id: 'stage-03',
    version: 'v0.3',
    stageNumber: '03',
    order: 3,
    title: 'Control de acceso por usuario, Educación Inicial y maestras compartidas',
    periodLabel: 'Multigrado y sesiones',
    category: 'Perfiles y Seguridad',
    summary:
      'Acceso personalizado para cada docente y ampliación de grados escolares desde Educación Inicial hasta 6to Grado.',
    highlights: [
      'Pantalla de inicio de sesión por nombre de usuario con verificación contra la base de datos y persistencia segura de ruta tras recargar.',
      'Cobertura completa para Educación Inicial (1er Nivel, 2do Nivel y 3er Nivel) y Educación Primaria (1er a 6to Grado).',
      'Soporte para maestras compartidas en múltiples niveles (como los tres niveles de Educación Inicial) y sección personal «Mis datos de maestra».',
      'Buscador global fijo de estudiantes en tiempo real por nombre, apellido, cédula escolar, grado o sección.',
    ],
  },
  {
    id: 'stage-04',
    version: 'v0.4',
    stageNumber: '04',
    order: 4,
    title: 'Importación masiva de nóminas PDF e Instrumentos de Evaluación (Beta)',
    periodLabel: 'Automatización docente',
    category: 'Importación y Datos',
    summary:
      'Herramientas administrativas para cargar listas oficiales en segundos y gestionar instrumentos de evaluación por grado.',
    highlights: [
      'Importador inteligente de PDFs de nóminas (compatible con formatos oficiales SAPCE), extrayendo grados, secciones, C.E./C.I., sexo, edad, fecha y lugar de nacimiento y representante.',
      'Comparación previa contra los alumnos ya registrados para evitar duplicados al guardar en Supabase.',
      'Módulo Instrumentos (Beta) exclusivo para el Administrador: creación de Escalas de Estimación, Listas de Cotejo, Rúbricas Analíticas y Registros de Observación con exportación a PDF.',
    ],
  },
  {
    id: 'stage-05',
    version: 'v0.5',
    stageNumber: '05',
    order: 5,
    title: 'Áreas extraacadémicas (Robótica, Inglés y Música) integradas en la boleta',
    periodLabel: 'Áreas complementarias',
    category: 'Extraacadémicas',
    summary:
      'Espacio dedicado para profesores especialistas y sincronización automática de sus indicadores dentro de la boleta oficial.',
    highlights: [
      'Cuentas independientes para profesores de Robótica, Inglés y Música con acceso transversal a todos los grados para cargar indicadores y evaluar estudiantes, sin acceso al resto de la gestión.',
      'Integración directa de los indicadores y estimaciones extraacadémicas dentro de la boleta del estudiante como un indicador más de la tabla, eliminando los íconos decorativos de estrella.',
      'Bloqueo de edición del texto y la estimación extraacadémica para maestras de aula: únicamente el profesor del área, el Supervisor (con confirmación) y el Administrador pueden modificarlos.',
      'Ordenamiento unificado de indicadores regulares y extraacadémicos tanto por grado como en la boleta individual, respetando ese orden en el evaluador y en el PDF.',
    ],
  },
  {
    id: 'stage-06',
    version: 'v0.6',
    stageNumber: '06',
    order: 6,
    title: 'Indicadores individuales simplificados, viñetas y límite de 1 hoja',
    periodLabel: 'Precisión en boletas',
    category: 'Indicadores',
    summary:
      'Flujo simplificado para asignar indicadores a un solo alumno, selección de viñetas y control visual del ajuste en una sola página.',
    highlights: [
      'Botón directo «Agregar indicador solo para [Alumno]» tanto desde la vista de la boleta como desde el banco de indicadores, evitando asignarlo por error al resto del grado.',
      'Selector de viñetas configurables por indicador (Square, Check, Point y Rombo) reflejadas en la vista previa y en el PDF generado.',
      'Anclaje automático de elementos inferiores de la plantilla (como la leyenda y firmas) para que permanezcan pegados debajo de la tabla de indicadores sin desplazarse indebidamente.',
      'Indicador visual en rojo sobre la boleta cuando la cantidad de indicadores o texto sobrepasa el límite de una sola hoja.',
    ],
  },
  {
    id: 'stage-07',
    version: 'v0.7',
    stageNumber: '07',
    order: 7,
    title: 'Perfil Supervisor con confirmaciones, sección Perfiles y auditoría',
    periodLabel: 'Supervisión y trazabilidad',
    category: 'Perfiles y Seguridad',
    summary:
      'Nuevo rol de supervisión integral con protección contra ediciones accidentales y registro de quién realizó cada actualización.',
    highlights: [
      'Creación del perfil Supervisor gestionado por el Administrador, con acceso a todos los grados, boletas, indicadores y evaluaciones (regulares y extraacadémicas), pero sin acceso al editor de plantilla ni a herramientas exclusivas de administración.',
      'Diálogo obligatorio de confirmación para el Supervisor antes de guardar cambios en datos del estudiante, indicadores, orden o evaluaciones, permitiendo cancelar si fue un toque por error.',
      'Renombramiento de la sección de gestión de usuarios a «Perfiles», agrupando Administrador, Maestras, Profesores de Extraacadémicas y Supervisores.',
      'Registro de auditoría visible exclusivamente para el Administrador que muestra qué usuario y rol realizó la última actualización de cada indicador, boleta o dato escolar.',
    ],
  },
  {
    id: 'stage-08',
    version: 'v0.8',
    stageNumber: '08',
    order: 8,
    title: 'Video local bajo demanda, barra móvil y edición multigrado de indicadores',
    periodLabel: 'Mejoras operativas',
    category: 'Indicadores',
    summary:
      'Optimización del acceso, navegación móvil y edición masiva de indicadores en múltiples grados a la vez.',
    highlights: [
      'Carga local del video de demostración (/demo.mp4) y su previsualización (/demo-preview.jpg) desde la carpeta public/, descargando el video únicamente al pulsar Play.',
      'Corrección de la barra superior y menú lateral en dispositivos móviles para que el botón «Cerrar sesión» y el desplazamiento del menú funcionen correctamente en pantallas pequeñas.',
      'Edición simultánea de un indicador en varios grados a la vez (grado actual, grados donde ya existe, solo Inicial, solo Primaria, todos o selección manual con creación automática si aún no existe), disponible tanto en indicadores regulares como en extraacadémicos.',
    ],
  },
  {
    id: 'stage-09',
    version: 'v0.9',
    stageNumber: '09',
    order: 9,
    title: 'Botones de guardado en verde sólido y Changelog del Administrador',
    periodLabel: 'Claridad e historial',
    category: 'Interfaz',
    summary:
      'Estandarización visual de todos los botones de guardado y nueva pestaña administrativa para consultar la evolución completa de la app.',
    highlights: [
      'Estandarización de todos los botones «Guardar» de la aplicación (indicadores, asignaciones, perfiles, alumnos, recomendaciones, confirmaciones, plantilla, BD y reintentos) con fondo verde sólido para distinguirlos de inmediato.',
      'Incorporación de la pestaña «Changelog» exclusiva para el Administrador con buscador, filtros por módulo y orden cronológico completo desde la creación de Boletazo.',
    ],
  },
  {
    id: 'stage-10',
    version: 'v0.10',
    stageNumber: '10',
    order: 10,
    title: 'Versionado en el pie de página y mensajes genéricos de acceso',
    periodLabel: 'Seguridad y versión',
    category: 'Perfiles y Seguridad',
    summary:
      'Visibilidad permanente de la versión vigente junto a la firma del desarrollador y protección ante enumeración de cuentas en el inicio de sesión.',
    highlights: [
      'Visualización de la versión actual de la aplicación junto a «by lizardi» en el pie de página general y en la pantalla de acceso, sincronizada con el Changelog.',
      'Unificación del mensaje de error en el inicio de sesión: al ingresar una credencial inválida o sin acceso, la aplicación indica únicamente que es errónea sin revelar el tipo de perfil ni detalles internos de la cuenta.',
    ],
  },
  {
    id: 'stage-11',
    version: 'v0.11',
    stageNumber: '11',
    order: 11,
    title: 'Verificación de evaluación por grado y vista «Todas las boletas»',
    periodLabel: 'Control por grado',
    category: 'Indicadores',
    summary:
      'Control completo del progreso evaluativo por grado en todos los perfiles y galería general previsualizada de las boletas.',
    highlights: [
      'Nuevo botón «Verificar evaluación» disponible para Administrador, Supervisor, Maestras y profesores de áreas Extraacadémicas, mostrando en todo el grado qué estudiantes están completamente evaluados y cuáles tienen indicadores pendientes.',
      'Detalle interactivo de los indicadores faltantes por estudiante con acceso directo para ir a evaluar de inmediato.',
      'Nueva pestaña «Todas las boletas» en el menú lateral con vista previa simultánea de las boletas en grilla, filtros por grado, búsqueda, estado evaluativo, detección de desborde de hoja y descarga directa en PDF.',
    ],
  },
  {
    id: 'stage-12',
    version: 'v0.12',
    stageNumber: '12',
    order: 12,
    title: 'Registro completo, transferencia de grado, revisión de supervisión, lapsos e historial',
    periodLabel: 'Control de momentos',
    category: 'Importación y Datos',
    summary:
      'Gestión integral del ciclo escolar por tres momentos/lapsos con cierre en solo lectura, historial archivado por período escolar, revisión de indicadores y traslado seguro de estudiantes.',
    highlights: [
      'Nuevo modal completo para registrar estudiantes con todos sus datos (cédula, sección, sexo, edad, nacimiento y representante) con detección de duplicados.',
      'Nueva herramienta «Transferir» exclusiva para Administrador y Supervisor para trasladar uno o varios alumnos de grado eligiendo «Con indicadores» o «Sin indicadores» tras confirmación explícita.',
      'Caja de recomendación y corrección debajo de cada indicador (aula y Extraacadémicas: Robótica, Inglés y Música) para Supervisión, con el botón «Usar corrección como indicador» para maestras y profesores.',
      'Separación independiente en Primer, Segundo y Tercer Lapso más la nueva pestaña «Lapsos e Historial» disponible para todos los roles, con súper confirmación al cerrar lapso, modo solo lectura automático (solo editable por Administrador), respaldo completo por período escolar y migración SQL aditiva no destructiva.',
    ],
  },
  {
    id: 'stage-13',
    version: 'v0.13',
    stageNumber: '13',
    order: 13,
    title: 'Sincronización docente entre lapsos, corrector ortográfico en español y estabilidad',
    periodLabel: 'Estabilidad docente',
    category: 'Indicadores',
    summary:
      'Actualización inmediata del nombre de la maestra en boletas y lapsos abiertos, eliminación del flujo de aprobación de indicadores, corrector ortográfico integrado y protección contra pantallas en blanco.',
    highlights: [
      'Al editar el nombre de una maestra en «Perfiles» o en «Mis datos de maestra», las boletas del lapso activo y de los lapsos abiertos se actualizan automáticamente en pantalla y en Supabase, conservando intactos los lapsos cerrados.',
      'Sincronización del nombre docente vigente al cambiar entre lapsos abiertos y prioridad al docente guardado en cada boleta para mostrar siempre el profesor correspondiente en cada lapso.',
      'Eliminación de los botones y estados de aprobación de indicadores, manteniendo exclusivamente la caja de recomendación de Supervisión y el botón «Usar corrección como indicador».',
      'Corrector ortográfico en español (nativo del navegador más sugerencias interactivas de tildes, ortografía, mayúscula inicial y espaciado) en todos los campos de creación y edición de indicadores.',
      'Protección global y por vista con ErrorBoundary, estabilización de efectos de previsualización de boletas y blindaje contra datos incompletos para evitar pantallas en blanco.',
    ],
  },
  {
    id: 'stage-14',
    version: 'v0.14',
    stageNumber: '14',
    order: 14,
    title: 'Plantilla oficial tamaño Legal (Oficio) y protección de diseños en Supabase',
    periodLabel: 'Formato Legal',
    category: 'Plantilla y PDF',
    summary:
      'Restauración de la estructura oficial de boleta en formato Legal/Oficio, recuperación automática de plantillas personalizadas en Supabase y eliminación del botón de reinicio de datos de prueba.',
    highlights: [
      'Eliminación definitiva del botón «Restablecer datos de prueba» de la pestaña Supabase para evitar reemplazos accidentales sobre los datos reales.',
      'Incorporación del formato oficial «Boleta Pedagógica (Legal / Oficio)» (215.9 × 355.6 mm) con ficha en cuadrícula (incluyendo Sexo y Edad), cuadro de Proyecto de Aprendizaje, matriz de 5 columnas, leyenda de escala y firmas.',
      'Recuperación automática de plantillas Legal/Oficio guardadas en Supabase aunque hayan quedado marcadas como inactivas, y nueva sección «Plantillas en Supabase» dentro de la Biblioteca de Plantillas.',
      'Protección para que las plantillas nunca se sobrescriban automáticamente desde fuera del editor visual.',
    ],
  },
  {
    id: 'stage-15',
    version: 'v0.15',
    stageNumber: '15',
    order: 15,
    title: 'Confirmación con pendientes al cambiar de lapso, Superadministrador y Administradores',
    periodLabel: 'Control de accesos',
    category: 'Perfiles y Seguridad',
    summary:
      'Modal obligatorio de confirmación con listado de evaluaciones faltantes antes de cambiar de momento escolar, ascenso del perfil principal a Superadministrador y nuevo rol Administrador restringido.',
    highlights: [
      'Confirmación obligatoria antes de cambiar entre 1er, 2do y 3er Lapso (tanto en «Lapsos e Historial» como en la barra rápida «Momento escolar»), mostrando resumen de avance, filtro por grado, buscador, estudiantes con pendientes e indicadores exactos sin calificar, con acceso directo «Ir a evaluar».',
      'Ascenso automático del usuario administrativo principal del plantel a «Superadministrador» con acceso total al sistema, Supabase, Instrumentos de Evaluación, vaciado controlado de base de datos y gestión de credenciales administrativas.',
      'Nuevo perfil «Administrador» gestionable por el Superadministrador desde «Perfiles» (sincronizado en Supabase sin modificar tablas existentes): puede administrar boletas, estudiantes, indicadores, lapsos, docentes, importación de PDFs y plantilla, pero queda bloqueado en el módulo Supabase, Instrumentos (Beta) y acciones críticas.',
    ],
  },
  {
    id: 'stage-16',
    version: 'v0.16',
    stageNumber: '16',
    order: 16,
    title: 'Avance automático de lapso exclusivo de Dirección y descarga ZIP ordenada por niveles',
    periodLabel: 'Flujo de lapsos',
    category: 'Plantilla y PDF',
    summary:
      'Simplificación del flujo docente dejando solo el Historial escolar para maestras y cambio automático de lapso al cerrar el momento activo, junto con exportación ZIP en carpetas ordenadas por Educación Inicial y grados.',
    highlights: [
      'Restricción del cambio de lapso exclusivamente a Superadministrador y Administrador: maestras de aula y profesores extraacadémicas trabajan directamente en el lapso vigente y disponen únicamente de la vista «Historial escolar» para consultar períodos archivados.',
      'Avance automático al siguiente lapso abierto cuando se cierra un lapso (por ejemplo, al cerrar el 1er Lapso el plantel pasa automáticamente al siguiente lapso disponible para que las maestras continúen sin interrupciones).',
      'Nueva estructura ordenada al descargar boletas en archivo ZIP (por grado, Educación Inicial o todos los grados) para Supervisores, Administradores y Superadministradores: organiza automáticamente en carpetas numeradas desde «01 - Educacion Inicial» (con 1er, 2do y 3er Nivel adentro) hasta «07 - 6to Grado» para ver todo ordenado al extraer.',
    ],
  },
  {
    id: 'stage-17',
    version: 'v0.17',
    stageNumber: '17',
    order: 17,
    title: 'Confirmación de cambios sin guardar al navegar entre módulos y simplificación de orden',
    periodLabel: 'Control de cambios',
    category: 'Interfaz',
    summary:
      'Advertencia preventiva antes de cambiar de módulo, grado o salir sin guardar borradores en Indicadores y formularios activos, junto con la limpieza del control de orden por boleta.',
    highlights: [
      'Nuevo modal de confirmación «Tienes cambios sin guardar» cuando intentas salir de «Indicadores por grado», «Indicadores del grado (Extraacadémica)», «Estudiantes y Boletas», «Encabezado y proyecto», «Mis datos de maestra», «Perfiles» o «Instrumentos (Beta)» con ediciones o textos escritos sin guardar.',
      'Protección extendida al cambiar de módulo desde la barra lateral, seleccionar otro estudiante en el buscador global, cambiar de grado o área dentro de Indicadores o cerrar sesión, detallando qué elementos quedarían sin guardar y ofreciendo «Quedarme y guardar» o «Salir sin guardar».',
      'Eliminación del botón «Usar orden del grado» en las boletas individuales para simplificar la interfaz de edición de indicadores.',
    ],
  },
  {
    id: 'stage-18',
    version: 'v0.18',
    stageNumber: '18',
    order: 18,
    title: 'Diseño completamente adaptable y redistribución de tarjetas y barras en boletas',
    periodLabel: 'Control de cambios',
    category: 'Interfaz',
    summary:
      'Reestructuración de barras laterales, cabecera del estudiante, registro de auditoría, barra de vista previa («Retraer»), formularios y botones dinámicos en todo tamaño de pantalla.',
    highlights: [
      'Reorganización de la barra lateral de estudiantes en «Estudiantes y Boletas» para que «Transferir» y «Agregar alumno» siempre queden contenidos dentro del panel sin desbordarse.',
      'Redistribución limpia de la ficha superior del estudiante (nombre, datos, barra de acciones «Transferir de grado» / «Eliminar alumno» y barra inferior de auditoría) y de la sección de evaluación para evitar saltos o apretones.',
      'Nueva distribución en dos filas balanceadas de la cabecera de vista previa de la boleta con «Ampliar» y «Retraer» en la esquina superior derecha y los botones de PDF, Por grado y Compartir alineados por debajo.',
      'Ajuste de grillas y envoltura adaptable en formularios de «Encabezado», «Perfiles», «Lapsos e Historial», «Todas las boletas», «Carga PDF», «Extraacadémicas» y botones dinámicos por alumno.',
    ],
  },
  {
    id: 'stage-19',
    version: 'v0.19',
    stageNumber: '19',
    order: 19,
    title: 'Vista limpia de supervisión y nueva pestaña «Revisión de indicadores»',
    periodLabel: 'Control de cambios',
    category: 'Indicadores',
    summary:
      'Simplificación total de la vista de indicadores para Supervisores y nueva pestaña «Revisión de indicadores» con acordeones exclusivos por grado para Supervisores, Administradores y Superadministradores.',
    highlights: [
      'Nueva pestaña «Revisión de indicadores» disponible en la barra lateral para Supervisores, Administradores y Superadministradores, organizada por grados en acordeones exclusivos (al abrir un grado se cierra automáticamente el anterior).',
      'Tarjetas depuradas para el perfil de Supervisor tanto en «Indicadores por grado» como en «Revisión de indicadores» y la evaluación de boletas: muestra únicamente el indicador, su área y el campo de recomendación, ocultando viñetas, asignación de alumnos, formularios de creación y controles de edición.',
      'Protección contra pérdida de cambios al escribir recomendaciones de supervisión sin guardar antes de cambiar de grado o de módulo.',
    ],
  },
  {
    id: 'stage-20',
    version: 'v0.20',
    stageNumber: '20',
    order: 20,
    title: 'Buscador en indicadores, campanita de notificaciones para maestras y mejora móvil en Verificar evaluación',
    periodLabel: 'Control de cambios',
    category: 'Interfaz',
    summary:
      'Buscador en tiempo real en los módulos de indicadores, sistema de notificaciones con campanita y contador para que las maestras revisen y acepten recomendaciones, y corrección móvil completa de «Verificar evaluación».',
    highlights: [
      'Nuevo buscador en tiempo real dentro de «Indicadores por grado» e «Indicadores del grado (Extraacadémica)» para filtrar por texto del indicador, área, número o recomendación de supervisión.',
      'Nueva campanita de notificaciones con contador numérico en la cabecera de maestras de aula y extraacadémicas que agrupa todas las recomendaciones pendientes de supervisión.',
      'Botón «Aceptar recomendación» tanto en el panel de la campanita como en cada tarjeta de indicador para confirmar la recomendación y retirarla de las notificaciones pendientes.',
      'Rediseño responsivo del modal «Verificar evaluación» para pantallas pequeñas: hoja completa en móviles, barras de filtros y buscador adaptables, resumen en cuadrícula 2×2 sin cortes y filas con botones a ancho completo.',
    ],
  },
  {
    id: 'stage-21',
    version: 'v0.21',
    stageNumber: '21',
    order: 21,
    title: 'Campanita de notificaciones extendida para Supervisores, Administradores y Superadministradores',
    periodLabel: 'Versión actual',
    category: 'Indicadores',
    summary:
      'Los perfiles de Supervisor, Administrador y Superadministrador ahora reciben en su campanita las mismas recomendaciones escritas a maestras de aula y extraacadémicas.',
    highlights: [
      'Campanita activa en la cabecera para Supervisores, Administradores y Superadministradores con el conteo de recomendaciones nuevas sin revisar.',
      'Cada notificación detalla el grado, área (incluidas materias extraacadémicas), la maestra destinataria, el indicador, la recomendación y quién la redactó.',
      'Botón «Marcar como vista» (individual y «Marcar vistas» global) por usuario para limpiar el contador personal sin borrar la recomendación pendiente para la maestra, y enlace directo «Ir a revisión» que abre el grado en «Revisión de indicadores».',
    ],
  },
];

export const CURRENT_APP_VERSION =
  CHANGELOG_ENTRIES[CHANGELOG_ENTRIES.length - 1]?.version ?? 'v0.1';
