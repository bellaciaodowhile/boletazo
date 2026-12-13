export type SpellIssueKind =
  | 'ortografia'
  | 'acentuacion'
  | 'mayuscula'
  | 'espaciado'
  | 'repeticion';

export interface SpellIssue {
  id: string;
  start: number;
  end: number;
  original: string;
  suggestion: string;
  kind: SpellIssueKind;
  reason: string;
}

export interface SpanishSpellCheckResult {
  issues: SpellIssue[];
  correctedText: string;
  hasIssues: boolean;
}

/**
 * Diccionario determinista de palabras frecuentes en indicadores pedagógicos
 * cuya forma sin tilde o con falta ortográfica es inequívoca en español.
 * Se evitan pares ambiguos (como "esta/está", "como/cómo", "logro/logró")
 * para no generar falsos positivos al docente.
 */
const SPANISH_PEDAGOGICAL_FIXES: Record<string, string> = {
  // Tildes en palabras frecuentes (-ción / -sión y vocabulario escolar)
  acentuacion: 'acentuación',
  accion: 'acción',
  acciones: 'acciones',
  actuacion: 'actuación',
  ademas: 'además',
  adicion: 'adición',
  afinacion: 'afinación',
  agil: 'ágil',
  alegria: 'alegría',
  alfabetica: 'alfabética',
  alfabetico: 'alfabético',
  alimentacion: 'alimentación',
  alli: 'allí',
  analisis: 'análisis',
  angel: 'ángel',
  angeles: 'ángeles',
  angulo: 'ángulo',
  angulos: 'ángulos',
  ano: 'año',
  anos: 'años',
  aplicacion: 'aplicación',
  aqui: 'aquí',
  arbol: 'árbol',
  arboles: 'árboles',
  area: 'área',
  areas: 'áreas',
  argumentacion: 'argumentación',
  armonia: 'armonía',
  articulacion: 'articulación',
  articulo: 'artículo',
  articulos: 'artículos',
  artistica: 'artística',
  artistico: 'artístico',
  asi: 'así',
  asociacion: 'asociación',
  atencion: 'atención',
  audicion: 'audición',
  autoevaluacion: 'autoevaluación',
  autonomia: 'autonomía',
  autonoma: 'autónoma',
  autonomo: 'autónomo',
  basica: 'básica',
  basicas: 'básicas',
  basico: 'básico',
  basicos: 'básicos',
  bibliografia: 'bibliografía',
  bilingue: 'bilingüe',
  biologia: 'biología',
  botanica: 'botánica',
  calculo: 'cálculo',
  calculos: 'cálculos',
  calificacion: 'calificación',
  caligrafia: 'caligrafía',
  caligrafica: 'caligráfica',
  caligrafico: 'caligráfico',
  cancion: 'canción',
  caracter: 'carácter',
  caracteristica: 'característica',
  caracteristicas: 'características',
  categoria: 'categoría',
  categorias: 'categorías',
  cientifica: 'científica',
  cientifico: 'científico',
  circulo: 'círculo',
  circulos: 'círculos',
  clasificacion: 'clasificación',
  codigo: 'código',
  codigos: 'códigos',
  coevaluacion: 'coevaluación',
  colaboracion: 'colaboración',
  companera: 'compañera',
  companeras: 'compañeras',
  companero: 'compañero',
  companeros: 'compañeros',
  comparacion: 'comparación',
  compasion: 'compasión',
  comprension: 'comprensión',
  comunicacion: 'comunicación',
  concentracion: 'concentración',
  conclusion: 'conclusión',
  condicion: 'condición',
  conduccion: 'conducción',
  conexion: 'conexión',
  confeccion: 'confección',
  construccion: 'construcción',
  contenido: 'contenido',
  cooperacion: 'cooperación',
  coordinacion: 'coordinación',
  correccion: 'corrección',
  cortesia: 'cortesía',
  creacion: 'creación',
  critica: 'crítica',
  critico: 'crítico',
  cuadricula: 'cuadrícula',
  cuidado: 'cuidado',
  debil: 'débil',
  decision: 'decisión',
  decodificacion: 'decodificación',
  decoracion: 'decoración',
  deduccion: 'deducción',
  definicion: 'definición',
  demostracion: 'demostración',
  demostro: 'demostró',
  descripcion: 'descripción',
  desempena: 'desempeña',
  desempeno: 'desempeño',
  despues: 'después',
  diagnostico: 'diagnóstico',
  dialogo: 'diálogo',
  dialogos: 'diálogos',
  didactica: 'didáctica',
  didactico: 'didáctico',
  diferenciacion: 'diferenciación',
  dificil: 'difícil',
  digito: 'dígito',
  digitos: 'dígitos',
  dinamica: 'dinámica',
  dinamico: 'dinámico',
  direccion: 'dirección',
  disena: 'diseña',
  diseno: 'diseño',
  disposicion: 'disposición',
  distincion: 'distinción',
  distribucion: 'distribución',
  division: 'división',
  dramatizacion: 'dramatización',
  ducacion: 'educación',
  ecologia: 'ecología',
  ecologica: 'ecológica',
  ecologico: 'ecológico',
  educacion: 'educación',
  ejecuccion: 'ejecución',
  ejecucion: 'ejecución',
  ejemplificacion: 'ejemplificación',
  elaboracion: 'elaboración',
  electrica: 'eléctrica',
  electrico: 'eléctrico',
  electronica: 'electrónica',
  electronico: 'electrónico',
  emocion: 'emoción',
  empatia: 'empatía',
  energia: 'energía',
  enfasis: 'énfasis',
  ensena: 'enseña',
  ensenanza: 'enseñanza',
  entonacion: 'entonación',
  enunciacion: 'enunciación',
  escucha: 'escucha',
  espacio: 'espacio',
  espanol: 'español',
  espaniol: 'español',
  espiritu: 'espíritu',
  estadistica: 'estadística',
  estetica: 'estética',
  estetico: 'estético',
  estimacion: 'estimación',
  estructura: 'estructura',
  etica: 'ética',
  etico: 'ético',
  evaluacion: 'evaluación',
  examenes: 'exámenes',
  exclamacion: 'exclamación',
  experimentacion: 'experimentación',
  explicacion: 'explicación',
  explicito: 'explícito',
  exploracion: 'exploración',
  expresion: 'expresión',
  extension: 'extensión',
  facil: 'fácil',
  facilmente: 'fácilmente',
  familia: 'familia',
  fisica: 'física',
  fisico: 'físico',
  fonetica: 'fonética',
  fonetico: 'fonético',
  formacion: 'formación',
  fraccion: 'fracción',
  frances: 'francés',
  funcion: 'función',
  geografia: 'geografía',
  geografica: 'geográfica',
  geografico: 'geográfico',
  geometria: 'geometría',
  geometrica: 'geométrica',
  geometrico: 'geométrico',
  grafica: 'gráfica',
  grafico: 'gráfico',
  gramatica: 'gramática',
  habito: 'hábito',
  habitos: 'hábitos',
  habil: 'hábil',
  higiene: 'higiene',
  hipotesis: 'hipótesis',
  historico: 'histórico',
  historica: 'histórica',
  identificacion: 'identificación',
  ilustracion: 'ilustración',
  imagenes: 'imágenes',
  imaginacion: 'imaginación',
  implicito: 'implícito',
  inclusion: 'inclusión',
  independencia: 'independencia',
  informacion: 'información',
  informatica: 'informática',
  ingles: 'inglés',
  innovacion: 'innovación',
  integracion: 'integración',
  interaccion: 'interacción',
  interes: 'interés',
  interpretacion: 'interpretación',
  interrogacion: 'interrogación',
  intervencion: 'intervención',
  introduccion: 'introducción',
  investigacion: 'investigación',
  jesus: 'Jesús',
  jose: 'José',
  jovenes: 'jóvenes',
  justificacion: 'justificación',
  lapices: 'lápices',
  lapiz: 'lápiz',
  leccion: 'lección',
  linea: 'línea',
  lineas: 'líneas',
  lingüistica: 'lingüística',
  linguistica: 'lingüística',
  logica: 'lógica',
  logico: 'lógico',
  ludica: 'lúdica',
  ludico: 'lúdico',
  manipulacion: 'manipulación',
  margenes: 'márgenes',
  maria: 'María',
  matematica: 'matemática',
  matematicas: 'matemáticas',
  mayuscula: 'mayúscula',
  mayusculas: 'mayúsculas',
  mecanica: 'mecánica',
  mecanico: 'mecánico',
  medicion: 'medición',
  melodia: 'melodía',
  melodias: 'melodías',
  metodo: 'método',
  metodos: 'métodos',
  metrica: 'métrica',
  minuscula: 'minúscula',
  minusculas: 'minúsculas',
  motricidad: 'motricidad',
  multiplicacion: 'multiplicación',
  musica: 'música',
  narracion: 'narración',
  nacion: 'nación',
  nina: 'niña',
  ninas: 'niñas',
  nino: 'niño',
  ninos: 'niños',
  nocion: 'noción',
  numero: 'número',
  numeros: 'números',
  numerica: 'numérica',
  numerico: 'numérico',
  nutricion: 'nutrición',
  observacion: 'observación',
  ocasion: 'ocasión',
  operacion: 'operación',
  opinion: 'opinión',
  oracion: 'oración',
  organizacion: 'organización',
  orientacion: 'orientación',
  ortografia: 'ortografía',
  ortografica: 'ortográfica',
  ortografico: 'ortográfico',
  pagina: 'página',
  paginas: 'páginas',
  parrafo: 'párrafo',
  parrafos: 'párrafos',
  participacion: 'participación',
  patron: 'patrón',
  pedagogia: 'pedagogía',
  pedagogica: 'pedagógica',
  pedagogico: 'pedagógico',
  pequena: 'pequeña',
  pequenas: 'pequeñas',
  pequeno: 'pequeño',
  pequenos: 'pequeños',
  percepcion: 'percepción',
  percusion: 'percusión',
  periodo: 'período',
  planificacion: 'planificación',
  plastica: 'plástica',
  plasticas: 'plásticas',
  plastico: 'plástico',
  posicion: 'posición',
  practica: 'práctica',
  precision: 'precisión',
  presentacion: 'presentación',
  prevencion: 'prevención',
  produccion: 'producción',
  programacion: 'programación',
  pronunciacion: 'pronunciación',
  proposito: 'propósito',
  propositos: 'propósitos',
  proteccion: 'protección',
  puntuacion: 'puntuación',
  quimica: 'química',
  rapida: 'rápida',
  rapidamente: 'rápidamente',
  rapido: 'rápido',
  razonamiento: 'razonamiento',
  reaccion: 'reacción',
  realizacion: 'realización',
  recitacion: 'recitación',
  recomendacion: 'recomendación',
  reconstruccion: 'reconstrucción',
  recreacion: 'recreación',
  rectangulo: 'rectángulo',
  rectangulos: 'rectángulos',
  redaccion: 'redacción',
  reflexion: 'reflexión',
  regimen: 'régimen',
  relacion: 'relación',
  representacion: 'representación',
  reproduccion: 'reproducción',
  resolucion: 'resolución',
  respiracion: 'respiración',
  reunion: 'reunión',
  revision: 'revisión',
  robotica: 'robótica',
  rotacion: 'rotación',
  seccion: 'sección',
  segun: 'según',
  seleccion: 'selección',
  semantica: 'semántica',
  semantico: 'semántico',
  senal: 'señal',
  senales: 'señales',
  sensibilizacion: 'sensibilización',
  silaba: 'sílaba',
  silabas: 'sílabas',
  simbolo: 'símbolo',
  simbolos: 'símbolos',
  simetria: 'simetría',
  simetrica: 'simétrica',
  simetrico: 'simétrico',
  sintactica: 'sintáctica',
  sintactico: 'sintáctico',
  sintesis: 'síntesis',
  situacion: 'situación',
  socializacion: 'socialización',
  solucion: 'solución',
  sustraccion: 'sustracción',
  tambien: 'también',
  tecnica: 'técnica',
  tecnicas: 'técnicas',
  tecnologia: 'tecnología',
  tecnologica: 'tecnológica',
  tecnologico: 'tecnológico',
  tematica: 'temática',
  teorica: 'teórica',
  teorico: 'teórico',
  todavia: 'todavía',
  tradicion: 'tradición',
  transcripcion: 'transcripción',
  traves: 'través',
  triangulo: 'triángulo',
  triangulos: 'triángulos',
  ubicacion: 'ubicación',
  union: 'unión',
  util: 'útil',
  utiles: 'útiles',
  utilizacion: 'utilización',
  valoracion: 'valoración',
  variacion: 'variación',
  version: 'versión',
  vision: 'visión',
  visualizacion: 'visualización',

  // Faltas ortográficas comunes (b/v, h, s/c/z, ll/y, n/m, rr, ñ)
  abilidad: 'habilidad',
  abilidades: 'habilidades',
  abil: 'hábil',
  abito: 'hábito',
  abitos: 'hábitos',
  actibidad: 'actividad',
  actibidades: 'actividades',
  aprendisaje: 'aprendizaje',
  aprendisajes: 'aprendizajes',
  aser: 'hacer',
  asistensia: 'asistencia',
  atraves: 'a través',
  atravez: 'a través',
  aveces: 'a veces',
  canbia: 'cambia',
  canbio: 'cambio',
  comprencion: 'comprensión',
  comunicasion: 'comunicación',
  conclucion: 'conclusión',
  conocimineto: 'conocimiento',
  conose: 'conoce',
  conoser: 'conocer',
  conparte: 'comparte',
  conpleta: 'completa',
  conpleto: 'completo',
  conportamiento: 'comportamiento',
  conprension: 'comprensión',
  consiencia: 'conciencia',
  convivensia: 'convivencia',
  creativida: 'creatividad',
  decicion: 'decisión',
  desarolla: 'desarrolla',
  desarollar: 'desarrollar',
  desarollo: 'desarrollo',
  desicion: 'decisión',
  desiplina: 'disciplina',
  diciplina: 'disciplina',
  diferensia: 'diferencia',
  divicion: 'división',
  ecselente: 'excelente',
  efisiencia: 'eficiencia',
  enpatia: 'empatía',
  enpieza: 'empieza',
  ensenansa: 'enseñanza',
  enseñansa: 'enseñanza',
  enserio: 'en serio',
  escelente: 'excelente',
  escribio: 'escribió',
  esplica: 'explica',
  esplicacion: 'explicación',
  esplicar: 'explicar',
  espresion: 'expresión',
  evaluasion: 'evaluación',
  evidensia: 'evidencia',
  exelente: 'excelente',
  experiensia: 'experiencia',
  extencion: 'extensión',
  hacerca: 'acerca',
  haci: 'así',
  inportante: 'importante',
  inplementa: 'implementa',
  inpulso: 'impulso',
  inclucion: 'inclusión',
  indibidual: 'individual',
  inisiativa: 'iniciativa',
  investigasion: 'investigación',
  lapis: 'lápiz',
  lapises: 'lápices',
  lenguage: 'lenguaje',
  motris: 'motriz',
  nececidad: 'necesidad',
  nesesaria: 'necesaria',
  nesesario: 'necesario',
  nonbre: 'nombre',
  observasion: 'observación',
  ocacion: 'ocasión',
  ortographia: 'ortografía',
  participasion: 'participación',
  pasiensia: 'paciencia',
  perseveransia: 'perseverancia',
  precicion: 'precisión',
  reconose: 'reconoce',
  reconoser: 'reconocer',
  redacsion: 'redacción',
  responsabilida: 'responsabilidad',
  secuensia: 'secuencia',
  sienpre: 'siempre',
  tanbien: 'también',
  tanpoco: 'tampoco',
  tienpo: 'tiempo',
  toleransia: 'tolerancia',
};

// Quitar la palabra ambigua "practica" del mapa si alguien escribe "practica la lectura" (verbo practicar).
delete SPANISH_PEDAGOGICAL_FIXES.practica;

const NB_NP_ALLOWLIST = new Set([
  'input',
  'inputs',
  'kanban',
  'online',
  'pinball',
  'rainbow',
  'unplug',
  'unplugged',
]);

function preserveOriginalCase(original: string, replacement: string): string {
  // Si es una frase con espacios como "a través" o nombre propio fijo ("Jesús"), respetar mayúscula inicial si el original la tenía
  if (
    replacement.includes(' ') ||
    /^[A-ZÁÉÍÓÚÑÜ]/.test(replacement)
  ) {
    if (original === original.toUpperCase() && original.length > 1) {
      return replacement.toUpperCase();
    }
    if (/^[A-ZÁÉÍÓÚÑÜ]/.test(original)) {
      return replacement.charAt(0).toUpperCase() + replacement.slice(1);
    }
    return replacement;
  }

  if (original === original.toUpperCase() && original.length > 1) {
    return replacement.toUpperCase();
  }
  if (/^[A-ZÁÉÍÓÚÑÜ]/.test(original)) {
    return replacement.charAt(0).toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

function stripDiacriticsLower(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function analyzeSpanishText(text: string): SpanishSpellCheckResult {
  if (!text || !text.trim()) {
    return { issues: [], correctedText: text, hasIssues: false };
  }

  const rawIssues: SpellIssue[] = [];
  const coveredRanges: Array<{ start: number; end: number }> = [];
  const overlaps = (s: number, e: number) =>
    coveredRanges.some((r) => s < r.end && e > r.start);

  // 1. Espacios múltiples consecutivos
  const multiSpaceRegex = / {2,}/g;
  let match: RegExpExecArray | null;
  while ((match = multiSpaceRegex.exec(text)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    rawIssues.push({
      id: `space_${start}_${end}`,
      start,
      end,
      original: match[0],
      suggestion: ' ',
      kind: 'espaciado',
      reason: 'Espacios dobles innecesarios',
    });
    coveredRanges.push({ start, end });
  }

  // 2. Espacio antes de coma, punto o punto y coma
  const spaceBeforePunctRegex = / +([,.;:!?])/g;
  while ((match = spaceBeforePunctRegex.exec(text)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (!overlaps(start, end)) {
      rawIssues.push({
        id: `punct_${start}_${end}`,
        start,
        end,
        original: match[0],
        suggestion: match[1],
        kind: 'espaciado',
        reason: 'Espacio antes del signo de puntuación',
      });
      coveredRanges.push({ start, end });
    }
  }

  // 3. Palabras repetidas consecutivamente (ej. "el el", "de de")
  const repeatWordRegex = /\b([A-Za-zÁÉÍÓÚáéíóúÜüÑñ]+)\s+\1\b/gi;
  while ((match = repeatWordRegex.exec(text)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (!overlaps(start, end)) {
      rawIssues.push({
        id: `rep_${start}_${end}`,
        start,
        end,
        original: match[0],
        suggestion: match[1],
        kind: 'repeticion',
        reason: 'Palabra repetida',
      });
      coveredRanges.push({ start, end });
    }
  }

  // 4. Análisis palabra por palabra: diccionario pedagógico + regla m antes de p/b
  const wordRegex = /[A-Za-zÁÉÍÓÚáéíóúÜüÑñ]+/g;
  while ((match = wordRegex.exec(text)) !== null) {
    const word = match[0];
    const start = match.index;
    const end = start + word.length;
    if (overlaps(start, end)) continue;

    const lower = word.toLowerCase();
    const dictFix = SPANISH_PEDAGOGICAL_FIXES[lower];
    if (dictFix && dictFix.toLowerCase() !== lower) {
      const cased = preserveOriginalCase(word, dictFix);
      const isAccentOnly =
        stripDiacriticsLower(lower) === stripDiacriticsLower(dictFix);
      rawIssues.push({
        id: `word_${start}_${end}`,
        start,
        end,
        original: word,
        suggestion: cased,
        kind: isAccentOnly ? 'acentuacion' : 'ortografia',
        reason: isAccentOnly
          ? 'Falta tilde o diéresis'
          : 'Posible error ortográfico',
      });
      coveredRanges.push({ start, end });
      continue;
    }

    // Regla española general: siempre "m" antes de "b" o "p" (nunca "nb" ni "np" dentro de la palabra)
    if (
      !NB_NP_ALLOWLIST.has(lower) &&
      /[a-záéíóúüñ]n[bp][a-záéíóúüñ]/i.test(word)
    ) {
      const fixedWord = word.replace(
        /([a-záéíóúüñ])n([bp])/gi,
        (_full, prevChar: string, bpChar: string) => {
          const isUpperM =
            word === word.toUpperCase() && word.length > 1;
          return `${prevChar}${isUpperM ? 'M' : 'm'}${bpChar}`;
        }
      );
      if (fixedWord !== word) {
        rawIssues.push({
          id: `mbmp_${start}_${end}`,
          start,
          end,
          original: word,
          suggestion: fixedWord,
          kind: 'ortografia',
          reason: 'Antes de «p» o «b» se escribe «m»',
        });
        coveredRanges.push({ start, end });
      }
    }
  }

  // 5. Letra inicial en minúscula al comienzo del indicador
  const firstLetterMatch = /^(\s*)([a-záéíóúüñ])/.exec(text);
  if (firstLetterMatch) {
    const start = firstLetterMatch[1].length;
    const end = start + 1;
    const origChar = firstLetterMatch[2];
    const upperChar = origChar.toLocaleUpperCase('es');
    const existingAtStart = rawIssues.find(
      (it) => it.start === start && it.end >= end
    );
    if (existingAtStart) {
      existingAtStart.suggestion =
        existingAtStart.suggestion.charAt(0).toLocaleUpperCase('es') +
        existingAtStart.suggestion.slice(1);
    } else if (!overlaps(start, end)) {
      rawIssues.push({
        id: `cap_${start}_${end}`,
        start,
        end,
        original: origChar,
        suggestion: upperChar,
        kind: 'mayuscula',
        reason: 'Iniciar el indicador con mayúscula',
      });
    }
  }

  const issues = rawIssues.sort((a, b) => a.start - b.start);

  // Construir texto corregido aplicando de derecha a izquierda
  let correctedText = text;
  for (let i = issues.length - 1; i >= 0; i -= 1) {
    const iss = issues[i];
    correctedText =
      correctedText.slice(0, iss.start) +
      iss.suggestion +
      correctedText.slice(iss.end);
  }

  return {
    issues,
    correctedText,
    hasIssues: issues.length > 0 && correctedText !== text,
  };
}

export function applySingleSpellIssue(text: string, issue: SpellIssue): string {
  if (
    issue.start < 0 ||
    issue.end > text.length ||
    text.slice(issue.start, issue.end) !== issue.original
  ) {
    return text;
  }
  return text.slice(0, issue.start) + issue.suggestion + text.slice(issue.end);
}
