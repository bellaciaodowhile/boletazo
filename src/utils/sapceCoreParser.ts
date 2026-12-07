import { GRADOS_ESCOLARES, GradoEscolar, TipoCedula } from '../types/school';

export interface PdfTextItemBox {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ParsedPdfStudent {
  rowNumber: string;
  nombres: string;
  apellidos: string;
  sexo: 'M' | 'F' | '';
  edad?: number;
  tipoCedula: TipoCedula;
  cedula: string;
  rawCedula: string;
  lugarNacimiento: string;
  fechaNacimiento: string;
  representante: string;
}

export interface ParsedSapceRoster {
  fileName: string;
  plantelNombre: string;
  codigoOmad: string;
  rif?: string;
  telefono?: string;
  anioEscolar: string;
  grado: GradoEscolar;
  gradoRaw: string;
  seccion: string;
  planEstudio?: string;
  docenteNombre: string;
  totalPages: number;
  students: ParsedPdfStudent[];
  warnings: string[];
}

const LOWER_PARTICLES = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e']);

export function formatSpanishName(raw: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';

  const hasLower = /[a-záéíóúüñ]/.test(cleaned);
  const hasUpper = /[A-ZÁÉÍÓÚÜÑ]/.test(cleaned);
  if (hasLower && hasUpper) {
    return cleaned;
  }

  return cleaned
    .toLowerCase()
    .split(' ')
    .filter(Boolean)
    .map((word, idx) => {
      if (idx > 0 && LOWER_PARTICLES.has(word)) {
        return word;
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

const PRIMARIA_GRADOS: GradoEscolar[] = [
  '1er Grado',
  '2do Grado',
  '3er Grado',
  '4to Grado',
  '5to Grado',
  '6to Grado',
];

export function normalizeGradoEscolar(rawText: string): {
  grado: GradoEscolar;
  gradoRaw: string;
  matched: boolean;
} {
  const normalized = rawText.replace(/\s+/g, ' ').trim();

  // 1. Detectar Educación Inicial (1er Nivel, 2do Nivel, 3er Nivel / Grupo / Sala / I-III)
  const nivelMatch = normalized.match(
    /\b(1(?:er|ero|ro)?|2(?:do)?|3(?:er|ero|ro)?|primer(?:o)?|segund[oa]|tercer(?:o)?|i{1,3})\s*(?:°|º)?\s*(?:nivel|grupo|sala|etapa)\b/i
  );
  if (nivelMatch) {
    const nTok = nivelMatch[1].toLowerCase();
    if (nTok === 'i' || nTok.startsWith('1') || nTok.startsWith('primer')) {
      return { grado: '1er Nivel', gradoRaw: nivelMatch[0], matched: true };
    }
    if (nTok === 'ii' || nTok.startsWith('2') || nTok.startsWith('segund')) {
      return { grado: '2do Nivel', gradoRaw: nivelMatch[0], matched: true };
    }
    if (nTok === 'iii' || nTok.startsWith('3') || nTok.startsWith('tercer')) {
      return { grado: '3er Nivel', gradoRaw: nivelMatch[0], matched: true };
    }
  }

  // Formato invertido "Nivel 1", "Nivel I", "Grupo 2"
  const nivelInvMatch = normalized.match(/\b(?:nivel|grupo|sala)\s*(1|2|3|i{1,3})\b/i);
  if (nivelInvMatch) {
    const nTok = nivelInvMatch[1].toLowerCase();
    if (nTok === '1' || nTok === 'i') {
      return { grado: '1er Nivel', gradoRaw: nivelInvMatch[0], matched: true };
    }
    if (nTok === '2' || nTok === 'ii') {
      return { grado: '2do Nivel', gradoRaw: nivelInvMatch[0], matched: true };
    }
    if (nTok === '3' || nTok === 'iii') {
      return { grado: '3er Nivel', gradoRaw: nivelInvMatch[0], matched: true };
    }
  }

  // 2. Detectar Educación Primaria (1er a 6to Grado)
  const match = normalized.match(
    /\b(1(?:er|ero|ro)?|2(?:do)?|3(?:er|ero|ro)?|4(?:to)?|5(?:to)?|6(?:to)?|primer(?:o)?|segund[oa]|tercer(?:o)?|cuart[oa]|quint[oa]|sext[oa])\s*(?:°|º)?\s*grado\b/i
  );

  const token = (match?.[1] ?? '').toLowerCase();
  if (token.startsWith('1') || token.startsWith('primer')) {
    return { grado: '1er Grado', gradoRaw: match?.[0] ?? '1er Grado', matched: true };
  }
  if (token.startsWith('2') || token.startsWith('segund')) {
    return { grado: '2do Grado', gradoRaw: match?.[0] ?? '2do Grado', matched: true };
  }
  if (token.startsWith('3') || token.startsWith('tercer')) {
    return { grado: '3er Grado', gradoRaw: match?.[0] ?? '3er Grado', matched: true };
  }
  if (token.startsWith('4') || token.startsWith('cuart')) {
    return { grado: '4to Grado', gradoRaw: match?.[0] ?? '4to Grado', matched: true };
  }
  if (token.startsWith('5') || token.startsWith('quint')) {
    return { grado: '5to Grado', gradoRaw: match?.[0] ?? '5to Grado', matched: true };
  }
  if (token.startsWith('6') || token.startsWith('sext')) {
    return { grado: '6to Grado', gradoRaw: match?.[0] ?? '6to Grado', matched: true };
  }

  const fallbackDigit = normalized.match(
    /N[ÓO]MINA\s+DE\s+ESTUDIANTES\s+([1-6])(?:er|do|to|ero|°|º)?/i
  );
  if (fallbackDigit?.[1]) {
    const idx = Number(fallbackDigit[1]) - 1;
    if (PRIMARIA_GRADOS[idx]) {
      return {
        grado: PRIMARIA_GRADOS[idx],
        gradoRaw: fallbackDigit[0],
        matched: true,
      };
    }
  }

  return { grado: GRADOS_ESCOLARES[3], gradoRaw: '', matched: false };
}

export function classifyCedula(rawCedula: string): {
  tipoCedula: TipoCedula;
  cedula: string;
} {
  const digits = rawCedula.replace(/\D/g, '');
  if (!digits) {
    return { tipoCedula: 'C.E.', cedula: '' };
  }
  // En Venezuela: Cédula Escolar (C.E.) tiene 10-12 dígitos; Cédula de Identidad (C.I.) tiene <= 9 dígitos
  if (digits.length >= 10) {
    return { tipoCedula: 'C.E.', cedula: digits };
  }
  return { tipoCedula: 'C.I.', cedula: digits };
}

function groupItemsIntoLines(items: PdfTextItemBox[], yTolerance = 3.2): PdfTextItemBox[][] {
  const sorted = [...items].sort((a, b) => {
    if (Math.abs(b.y - a.y) > yTolerance) {
      return b.y - a.y;
    }
    return a.x - b.x;
  });

  const lines: PdfTextItemBox[][] = [];
  for (const item of sorted) {
    const lastLine = lines[lines.length - 1];
    if (!lastLine) {
      lines.push([item]);
      continue;
    }
    const avgY = lastLine.reduce((sum, it) => sum + it.y, 0) / lastLine.length;
    if (Math.abs(item.y - avgY) <= yTolerance) {
      lastLine.push(item);
    } else {
      lines.push([item]);
    }
  }

  for (const line of lines) {
    line.sort((a, b) => a.x - b.x);
  }
  return lines;
}

function joinLineItems(line: PdfTextItemBox[]): string {
  return line
    .map((it) => it.str)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function joinCellItems(items: PdfTextItemBox[]): string {
  if (items.length === 0) return '';
  const lines = groupItemsIntoLines(items, 2.5);
  return lines.map((line) => joinLineItems(line)).join(' ').replace(/\s+/g, ' ').trim();
}

function cleanStudentName(raw: string): { apellidos: string; nombres: string } {
  const withoutFootnote = raw
    .replace(/\s*\(\s*[123]\s*\)\s*$/g, '')
    .replace(/\(\s*[123]\s*\)(?=\s|$)/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const commaIdx = withoutFootnote.indexOf(',');
  if (commaIdx !== -1) {
    const rawApellidos = withoutFootnote.slice(0, commaIdx).trim();
    const rawNombres = withoutFootnote.slice(commaIdx + 1).trim();
    return {
      apellidos: formatSpanishName(rawApellidos),
      nombres: formatSpanishName(rawNombres),
    };
  }

  const parts = withoutFootnote.split(' ').filter(Boolean);
  if (parts.length >= 3) {
    const mid = Math.ceil(parts.length / 2);
    return {
      apellidos: formatSpanishName(parts.slice(0, mid).join(' ')),
      nombres: formatSpanishName(parts.slice(mid).join(' ')),
    };
  }

  return {
    apellidos: formatSpanishName(parts[0] ?? ''),
    nombres: formatSpanishName(parts.slice(1).join(' ') || withoutFootnote),
  };
}

interface TableHeaderGeometry {
  headerY: number;
  noX: number;
  estX: number;
  sexX: number;
  edadX: number;
  cedX: number;
  locX: number;
  fnX: number;
  repX: number;
}

function detectTableHeader(items: PdfTextItemBox[]): TableHeaderGeometry | null {
  const lines = groupItemsIntoLines(items, 4);
  for (const line of lines) {
    const joined = joinLineItems(line).toUpperCase();
    if (
      joined.includes('ESTUDIANTE') &&
      (joined.includes('REPRESENTANTE') ||
        joined.includes('CÉDULA') ||
        joined.includes('CEDULA'))
    ) {
      const findX = (pattern: RegExp, fallback: number): number => {
        const found = line.find((it) => pattern.test(it.str.trim()));
        return found ? found.x : fallback;
      };

      const headerY =
        line.reduce((sum, it) => sum + it.y, 0) / Math.max(1, line.length);
      const noItem = line.find((it) => /^n[°ºo]?(?:\s+estudiante)?$/i.test(it.str.trim()));
      const estItem = line.find((it) => /estudiante/i.test(it.str.trim()));
      const noX = noItem ? noItem.x : 19;
      const rawEstX = estItem ? estItem.x : 33;
      const estX = Math.abs(rawEstX - noX) < 6 ? noX + 23 : rawEstX;
      const sexX = findX(/^sex/i, 208);
      const edadX = findX(/^edad$/i, 227);
      const cedX = findX(/^c[eé]dula/i, 259);
      const locX = findX(/^localidad$/i, 315);
      const fnX = findX(/^f\.?\s*n\.?$/i, 380);
      const repX = findX(/^representante$/i, 410);

      return {
        headerY,
        noX,
        estX,
        sexX,
        edadX,
        cedX,
        locX,
        fnX,
        repX,
      };
    }
  }
  return null;
}

export function parseSapcePages(
  pages: PdfTextItemBox[][],
  fileName: string
): ParsedSapceRoster {
  const warnings: string[] = [];
  const allStudents: ParsedPdfStudent[] = [];

  let plantelNombre = '';
  let codigoOmad = '';
  let rif = '';
  let telefono = '';
  let anioEscolar = '';
  let grado: GradoEscolar = '1er Grado';
  let gradoRaw = '';
  let gradoMatched = false;
  let seccion = 'A';
  let planEstudio = '';
  let docenteNombre = '';

  pages.forEach((pageItems, pageIdx) => {
    const lines = groupItemsIntoLines(pageItems, 4.5);
    const headerGeom = detectTableHeader(pageItems);
    const headerCutoffY = headerGeom ? headerGeom.headerY + 3 : -Infinity;

    for (const line of lines) {
      const text = joinLineItems(line);
      if (!text) continue;

      if (!plantelNombre && pageIdx === 0) {
        if (/unidad\s+educativa|u\.?\s*e\.?\s*p\.?|colegio|escuela/i.test(text)) {
          plantelNombre = text.replace(/\s+/g, ' ').trim();
        }
      }

      if (!codigoOmad) {
        const omadMatch = text.match(/c[óo]digo\s*(?:omad|dea)\s*:?\s*([a-z0-9-]+)/i);
        if (omadMatch?.[1]) {
          codigoOmad = omadMatch[1].trim().toUpperCase();
        }
      }

      if (!rif) {
        const rifMatch = text.match(/rif\s*:?\s*([jvgpe]-?\d{5,10}-?\d?)/i);
        if (rifMatch?.[1]) {
          rif = rifMatch[1].trim().toUpperCase();
        }
      }

      if (!telefono) {
        const telMatch = text.match(/tel[eé]fono\s*:?\s*([\d().\s-]{6,})/i);
        if (telMatch?.[1]) {
          telefono = telMatch[1].trim();
        }
      }

      if (!anioEscolar) {
        const anioMatch = text.match(/a[ñn]o\s+escolar\s*:?\s*(\d{4}\s*[-–/]\s*\d{4})/i);
        if (anioMatch?.[1]) {
          anioEscolar = anioMatch[1].replace(/\s+/g, '').replace(/[–/]/g, '-');
        }
      }

      if (!gradoMatched && /(?:grado|nivel|grupo|sala|n[óo]mina)/i.test(text)) {
        const gRes = normalizeGradoEscolar(text);
        if (gRes.matched) {
          grado = gRes.grado;
          gradoRaw = gRes.gradoRaw;
          gradoMatched = true;
        }
      }

      if (/secci[óo]n/i.test(text)) {
        const secMatch = text.match(
          /secci[óo]n\s*[:\s]*['"“”‘’`´]*([A-Z0-9]{1,3})['"“”‘’`´]*/i
        );
        if (secMatch?.[1]) {
          seccion = secMatch[1].trim().toUpperCase();
        }
      }

      if (!planEstudio && /plan\s+de\s+estudio/i.test(text)) {
        const planMatch = text.match(/plan\s+de\s+estudio\s*:?\s*(.+)/i);
        if (planMatch?.[1]) {
          planEstudio = planMatch[1].trim();
        }
      }

      const lineAvgY =
        line.reduce((sum, it) => sum + it.y, 0) / Math.max(1, line.length);
      const isOutsideStudentRows =
        lineAvgY > headerCutoffY ||
        /totales|inscritos|docente|profesor|maestr[ao]|tutor/i.test(text);
      if (!docenteNombre && isOutsideStudentRows) {
        const docMatch = text.match(
          /(?:docente(?:\s+gu[ií]a)?|profesor(?:a)?(?:\s+gu[ií]a)?|maestr[ao])\s*:\s*([^|]+)$/i
        );
        if (docMatch?.[1]) {
          const candidate = docMatch[1]
            .replace(/firma.*$/i, '')
            .replace(/c\.?\s*i\.?.*$/i, '')
            .trim();
          if (candidate.length >= 3) {
            docenteNombre = formatSpanishName(candidate);
          }
        }
      }
    }

    if (!headerGeom) {
      warnings.push(
        `Página ${pageIdx + 1}: no se encontró el encabezado de la tabla de nómina.`
      );
      return;
    }

    let footerTopY = 55;
    for (const line of lines) {
      const text = joinLineItems(line);
      if (/^(?:inscritos\s+para|totales:|p[áa]gina\s+\d+)/i.test(text)) {
        const maxLineY = Math.max(...line.map((it) => it.y));
        if (maxLineY < headerGeom.headerY - 20 && maxLineY > footerTopY) {
          footerTopY = maxLineY;
        }
      }
    }

    const bodyItems = pageItems.filter(
      (it) => it.y < headerGeom.headerY - 4 && it.y > footerTopY + 3
    );

    const noBoundRight = (headerGeom.noX + headerGeom.estX) / 2;
    const rowAnchors = bodyItems
      .filter((it) => it.x < noBoundRight && /^\d{1,3}$/.test(it.str.trim()))
      .sort((a, b) => b.y - a.y);

    if (rowAnchors.length === 0) {
      warnings.push(`Página ${pageIdx + 1}: no se detectaron filas numeradas.`);
      return;
    }

    const boundNoEst = (headerGeom.noX + headerGeom.estX) / 2;
    const boundEstSex = headerGeom.sexX - 6;
    const boundSexEdad = (headerGeom.sexX + headerGeom.edadX) / 2 + 2;
    const boundEdadCed = headerGeom.cedX - 14;
    const boundCedLoc = headerGeom.locX - 10;
    const boundLocFn = headerGeom.fnX - 12;
    const boundFnRep = headerGeom.repX - 5;

    for (let i = 0; i < rowAnchors.length; i++) {
      const anchor = rowAnchors[i];
      const topY = anchor.y + 4.5;
      const bottomY =
        i + 1 < rowAnchors.length
          ? rowAnchors[i + 1].y + 4.5
          : Math.max(footerTopY + 3, anchor.y - 26);

      const rowItems = bodyItems.filter((it) => it.y <= topY && it.y > bottomY);

      const estItems: PdfTextItemBox[] = [];
      const sexItems: PdfTextItemBox[] = [];
      const edadItems: PdfTextItemBox[] = [];
      const cedItems: PdfTextItemBox[] = [];
      const locItems: PdfTextItemBox[] = [];
      const fnItems: PdfTextItemBox[] = [];
      const repItems: PdfTextItemBox[] = [];

      for (const it of rowItems) {
        if (it.x < boundNoEst) continue;
        const centerX = it.x + it.width / 2;

        if (it.x >= boundFnRep) {
          repItems.push(it);
        } else if (centerX >= boundLocFn && it.x >= boundLocFn - 4) {
          fnItems.push(it);
        } else if (centerX >= boundCedLoc && it.x >= boundCedLoc - 4) {
          locItems.push(it);
        } else if (centerX >= boundEdadCed && it.x >= boundEdadCed - 4) {
          cedItems.push(it);
        } else if (centerX >= boundSexEdad) {
          edadItems.push(it);
        } else if (it.x >= boundEstSex) {
          sexItems.push(it);
        } else {
          estItems.push(it);
        }
      }

      const rawStudentName = joinCellItems(estItems);
      if (!rawStudentName) continue;

      const { apellidos, nombres } = cleanStudentName(rawStudentName);
      const rawSex = joinCellItems(sexItems).toUpperCase();
      const sexo: 'M' | 'F' | '' = rawSex.startsWith('M')
        ? 'M'
        : rawSex.startsWith('F')
          ? 'F'
          : '';
      const rawEdadDigits = joinCellItems(edadItems).replace(/\D/g, '');
      const edad = rawEdadDigits ? Number(rawEdadDigits) : undefined;
      const rawCedula = joinCellItems(cedItems);
      const { tipoCedula, cedula } = classifyCedula(rawCedula);
      const lugarNacimiento = formatSpanishName(joinCellItems(locItems));
      const fechaNacimiento = joinCellItems(fnItems).replace(/\s+/g, '');
      const representante = formatSpanishName(joinCellItems(repItems));

      allStudents.push({
        rowNumber: anchor.str.trim(),
        nombres,
        apellidos,
        sexo,
        edad,
        tipoCedula,
        cedula,
        rawCedula,
        lugarNacimiento,
        fechaNacimiento,
        representante,
      });
    }
  });

  if (!gradoMatched) {
    warnings.push(
      'No se identificó el grado automáticamente; revisa y ajústalo antes de importar.'
    );
  }
  if (!docenteNombre) {
    warnings.push(
      'Este PDF no incluye el nombre del docente/profesor(a); puedes escribirlo o confirmarlo antes de importar.'
    );
  }

  return {
    fileName,
    plantelNombre,
    codigoOmad,
    rif: rif || undefined,
    telefono: telefono || undefined,
    anioEscolar,
    grado,
    gradoRaw,
    seccion,
    planEstudio: planEstudio || undefined,
    docenteNombre,
    totalPages: pages.length,
    students: allStudents,
    warnings,
  };
}
