import { jsPDF } from 'jspdf';
import {
  ConfiguracionPlantel,
  Estudiante,
  InstrumentoEvaluacion,
  Maestra,
  CriterioInstrumento,
} from '../types/school';

interface AspectoGroup {
  label: string;
  criterios: CriterioInstrumento[];
}

export function groupCriteriosByAspecto(
  criterios: CriterioInstrumento[]
): AspectoGroup[] {
  const groups: AspectoGroup[] = [];
  for (const crit of criterios) {
    const label = (crit.aspecto || 'CRITERIOS').trim() || 'CRITERIOS';
    const last = groups[groups.length - 1];
    if (last && last.label.toLowerCase() === label.toLowerCase()) {
      last.criterios.push(crit);
    } else {
      groups.push({ label, criterios: [crit] });
    }
  }
  return groups;
}

export function buildInstrumentoPdfFilename(
  instrumento: InstrumentoEvaluacion,
  seccionLabel?: string
): string {
  const safe = (val: string) =>
    val
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '');

  const gradoSlug = safe(instrumento.grado) || 'Grado';
  const secSlug =
    seccionLabel && seccionLabel !== 'Todas' ? `_${safe(seccionLabel)}` : '';
  const titleSlug = safe(instrumento.titulo).slice(0, 32) || 'Instrumento';
  return `Instrumento_${gradoSlug}${secSlug}_${titleSlug}.pdf`;
}

export function downloadInstrumentoHorizontalPdf(params: {
  instrumento: InstrumentoEvaluacion;
  plantel: ConfiguracionPlantel;
  maestra?: Maestra | null;
  students: Estudiante[];
  seccionLabel?: string;
  blankMode?: boolean;
  studentSide?: 'left' | 'right';
}): void {
  const {
    instrumento,
    plantel,
    maestra,
    students,
    seccionLabel = 'Todas',
    blankMode = false,
    studentSide = 'left',
  } = params;

  // Hoja Carta Horizontal (279.4 mm x 215.9 mm)
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'letter',
  });

  const pageWidth = pdf.internal.pageSize.getWidth(); // 279.4
  const pageHeight = pdf.internal.pageSize.getHeight(); // 215.9
  const marginX = 10;
  const marginTop = 10;
  const contentWidth = pageWidth - marginX * 2; // 259.4 mm

  const criterios = instrumento.criterios;
  const aspectoGroups = groupCriteriosByAspecto(criterios);
  const escalaById = new Map(instrumento.escalas.map((e) => [e.id, e]));

  // Filas de estudiantes (si blankMode o sin estudiantes, 15 filas numeradas en blanco)
  const rows: Array<{ num: number; name: string; id: string | null }> =
    blankMode || students.length === 0
      ? Array.from({ length: Math.max(12, students.length || 15) }, (_, i) => ({
          num: i + 1,
          name: '',
          id: null,
        }))
      : students.map((st, idx) => ({
          num: idx + 1,
          name: `${st.apellidos}, ${st.nombres}`,
          id: st.id,
        }));

  // Cálculo de anchos de columnas
  const numColW = 8;
  const nameColW = 68;
  const studentBlockW = numColW + nameColW; // 76 mm
  const totalColW = 18;
  const availableCriteriaW = Math.max(
    40,
    contentWidth - studentBlockW - totalColW
  );
  const critCount = Math.max(1, criterios.length);
  const critColW = Math.min(24, availableCriteriaW / critCount);
  const tableTotalW =
    studentBlockW +
    (criterios.length > 0 ? criterios.length * critColW : 36) +
    totalColW;

  const aspectHeaderH = 9;
  const critHeaderH = 38;
  const fullHeaderH = aspectHeaderH + critHeaderH;

  const drawTopMetadata = (pageNum: number) => {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(71, 85, 105);
    pdf.text(
      `${(plantel.nombrePlantel || '').toUpperCase()}  ·  ${
        instrumento.lapso || plantel.anioEscolar || ''
      }`,
      marginX,
      marginTop + 3.5
    );
    pdf.setFont('helvetica', 'normal');
    pdf.text(`Pág. ${pageNum}`, pageWidth - marginX, marginTop + 3.5, {
      align: 'right',
    });

    // Título centrado estilo instrumento de referencia
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(12);
    pdf.setTextColor(15, 23, 42);
    pdf.text(
      (instrumento.titulo || 'INSTRUMENTO DE EVALUACIÓN').toUpperCase(),
      pageWidth / 2,
      marginTop + 9.5,
      { align: 'center' }
    );

    // Línea 1: Tema / Proyecto
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(30, 41, 59);
    const temaLabel = 'TEMA / PROYECTO DE APRENDIZAJE: ';
    pdf.text(temaLabel, marginX, marginTop + 15.2);
    const temaLabelW = pdf.getTextWidth(temaLabel);
    pdf.setFont('helvetica', 'normal');
    pdf.text(
      instrumento.proyectoAprendizaje || '________________________________________________________',
      marginX + temaLabelW,
      marginTop + 15.2,
      { maxWidth: contentWidth - temaLabelW }
    );

    // Línea 2: Área · Fecha · Grado y Sección · Docente
    const secText =
      seccionLabel === 'Todas'
        ? instrumento.grado
        : `${instrumento.grado} · Sección ${seccionLabel}`;
    const line2 = `ÁREA: ${instrumento.areaAprendizaje || 'General'}    |    FECHA: ${
      instrumento.fechaAplicacion || '____/____/____'
    }    |    GRADO Y SECCIÓN: ${secText}    |    DOCENTE: ${
      maestra?.nombre || 'Por asignar'
    }`;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.6);
    pdf.text(line2, marginX, marginTop + 20, { maxWidth: contentWidth });

    return marginTop + 23;
  };

  const drawVerticalTextInCell = (
    text: string,
    cellX: number,
    cellYTop: number,
    cellW: number,
    cellH: number,
    fontSizePt: number,
    bold = false
  ) => {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal');
    pdf.setFontSize(fontSizePt);
    const maxVerticalLen = Math.max(10, cellH - 4);
    const wrapped = pdf.splitTextToSize(text, maxVerticalLen) as string[];
    const lines = wrapped.slice(0, Math.max(1, Math.floor((cellW - 2) / 3.1)));
    const lineSpacing = Math.min(3.4, (cellW - 1.5) / Math.max(1, lines.length));
    const totalBlockThickness = (lines.length - 1) * lineSpacing;
    const startX = cellX + cellW / 2 - totalBlockThickness / 2 + 1;
    const baseY = cellYTop + cellH - 2.2;

    lines.forEach((ln, idx) => {
      pdf.text(ln, startX + idx * lineSpacing, baseY, {
        angle: 90,
      });
    });
  };

  const drawMatrixHeader = (y: number): number => {
    const startX = marginX;

    // Fondo blanco/gris suave para cabecera
    pdf.setDrawColor(51, 65, 85);
    pdf.setLineWidth(0.28);

    const drawStudentCorner = (cornerX: number) => {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(cornerX, y, studentBlockW, fullHeaderH, 'FD');

      // Línea divisoria diagonal suave o texto arriba/abajo como la referencia
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.2);
      pdf.setTextColor(30, 58, 138);
      pdf.text('CRITERIOS A EVALUAR  →', cornerX + studentBlockW - 3, y + 5.5, {
        align: 'right',
      });

      pdf.setDrawColor(203, 213, 225);
      pdf.line(cornerX + 2, y + 8, cornerX + studentBlockW - 2, y + 8);

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.6);
      pdf.setTextColor(15, 23, 42);
      pdf.text(
        'N°    ESTUDIANTES (APELLIDOS Y NOMBRES)',
        cornerX + 3,
        y + fullHeaderH - 4
      );
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(6.8);
      pdf.setTextColor(71, 85, 105);
      pdf.text(
        `Tipo: ${instrumento.tipo}`,
        cornerX + 3,
        y + fullHeaderH - 9
      );
      pdf.setDrawColor(51, 65, 85);
    };

    const drawTotalCol = (totX: number) => {
      pdf.setFillColor(241, 245, 249);
      pdf.rect(totX, y, totalColW, fullHeaderH, 'FD');
      pdf.setTextColor(15, 23, 42);
      drawVerticalTextInCell('TOTAL / RESUMEN', totX, y, totalColW, fullHeaderH, 7.6, true);
    };

    const drawCriteriaCols = (critStartX: number) => {
      if (criterios.length === 0) {
        pdf.setFillColor(248, 250, 252);
        pdf.rect(critStartX, y, 36, fullHeaderH, 'FD');
        pdf.setFont('helvetica', 'italic');
        pdf.setFontSize(7);
        pdf.text('Sin criterios', critStartX + 18, y + fullHeaderH / 2, {
          align: 'center',
        });
        return;
      }

      // Fila superior: Aspectos agrupados
      let gx = critStartX;
      for (const grp of aspectoGroups) {
        const gw = grp.criterios.length * critColW;
        pdf.setFillColor(30, 64, 175);
        pdf.rect(gx, y, gw, aspectHeaderH, 'FD');
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(6.9);
        pdf.setTextColor(255, 255, 255);
        pdf.text(grp.label.toUpperCase(), gx + gw / 2, y + 5.8, {
          align: 'center',
          maxWidth: gw - 2,
        });
        gx += gw;
      }

      // Fila inferior: Criterios en vertical
      let cx = critStartX;
      for (const crit of criterios) {
        pdf.setFillColor(248, 250, 252);
        pdf.rect(cx, y + aspectHeaderH, critColW, critHeaderH, 'FD');
        pdf.setTextColor(15, 23, 42);
        drawVerticalTextInCell(
          crit.descripcion || 'Criterio',
          cx,
          y + aspectHeaderH,
          critColW,
          critHeaderH,
          6.8,
          false
        );
        cx += critColW;
      }
    };

    const criteriaTotalW = criterios.length > 0 ? criterios.length * critColW : 36;
    if (studentSide === 'left') {
      drawStudentCorner(startX);
      drawCriteriaCols(startX + studentBlockW);
      drawTotalCol(startX + studentBlockW + criteriaTotalW);
    } else {
      drawTotalCol(startX);
      drawCriteriaCols(startX + totalColW);
      drawStudentCorner(startX + totalColW + criteriaTotalW);
    }

    return y + fullHeaderH;
  };

  let pageNumber = 1;
  let cursorY = drawTopMetadata(pageNumber);
  cursorY = drawMatrixHeader(cursorY);

  const rowH = 6.6;
  const bottomLimit = pageHeight - 24;
  const criteriaTotalW = criterios.length > 0 ? criterios.length * critColW : 36;

  rows.forEach((row, idx) => {
    if (cursorY + rowH > bottomLimit) {
      pdf.addPage('letter', 'landscape');
      pageNumber += 1;
      cursorY = drawTopMetadata(pageNumber);
      cursorY = drawMatrixHeader(cursorY);
    }

    if (idx % 2 === 1) {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(marginX, cursorY, tableTotalW, rowH, 'F');
    }

    pdf.setDrawColor(100, 116, 139);
    pdf.setLineWidth(0.2);

    const drawStudentRowCells = (sx: number) => {
      pdf.rect(sx, cursorY, numColW, rowH);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.2);
      pdf.setTextColor(51, 65, 85);
      pdf.text(String(row.num), sx + numColW / 2, cursorY + 4.5, {
        align: 'center',
      });

      pdf.rect(sx + numColW, cursorY, nameColW, rowH);
      if (row.name) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7.2);
        pdf.setTextColor(15, 23, 42);
        pdf.text(row.name, sx + numColW + 2, cursorY + 4.5, {
          maxWidth: nameColW - 3.5,
        });
      }
    };

    const marks = row.id ? instrumento.evaluaciones?.[row.id] ?? {} : {};
    const countsByCode = new Map<string, number>();

    const drawCriteriaRowCells = (cxStart: number) => {
      if (criterios.length === 0) {
        pdf.rect(cxStart, cursorY, 36, rowH);
        return;
      }
      let cx = cxStart;
      for (const crit of criterios) {
        pdf.rect(cx, cursorY, critColW, rowH);
        if (!blankMode && row.id) {
          const escId = marks[crit.id];
          const esc = escId ? escalaById.get(escId) : undefined;
          if (esc) {
            const code = esc.codigo.trim() || esc.etiqueta.slice(0, 2).toUpperCase();
            countsByCode.set(code, (countsByCode.get(code) ?? 0) + 1);
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(7.4);
            pdf.setTextColor(30, 58, 138);
            pdf.text(code, cx + critColW / 2, cursorY + 4.5, { align: 'center' });
          }
        }
        cx += critColW;
      }
    };

    const drawTotalRowCell = (tx: number) => {
      pdf.rect(tx, cursorY, totalColW, rowH);
      if (!blankMode && row.id && countsByCode.size > 0) {
        const summary = Array.from(countsByCode.entries())
          .map(([k, v]) => `${v}${k}`)
          .join(' ');
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(6.5);
        pdf.setTextColor(30, 41, 59);
        pdf.text(summary, tx + totalColW / 2, cursorY + 4.5, {
          align: 'center',
          maxWidth: totalColW - 2,
        });
      }
    };

    if (studentSide === 'left') {
      drawStudentRowCells(marginX);
      drawCriteriaRowCells(marginX + studentBlockW);
      drawTotalRowCell(marginX + studentBlockW + criteriaTotalW);
    } else {
      drawTotalRowCell(marginX);
      drawCriteriaRowCells(marginX + totalColW);
      drawStudentRowCells(marginX + totalColW + criteriaTotalW);
    }

    cursorY += rowH;
  });

  // Leyenda de escalas + firmas al pie de la última página
  const legendText = instrumento.escalas
    .map((e) => `${e.codigo || e.etiqueta} = ${e.etiqueta}`)
    .join('   ·   ');

  const footerY = Math.min(pageHeight - 13, cursorY + 6);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7);
  pdf.setTextColor(51, 65, 85);
  pdf.text(`LEYENDA DE ESTIMACIÓN: ${legendText}`, marginX, footerY, {
    maxWidth: contentWidth - 110,
  });

  if (instrumento.observaciones?.trim()) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.8);
    pdf.text(
      `Obs.: ${instrumento.observaciones.trim()}`,
      marginX,
      footerY + 4.2,
      { maxWidth: contentWidth - 110 }
    );
  }

  // Firma Docente
  pdf.setDrawColor(100, 116, 139);
  pdf.line(pageWidth - marginX - 96, footerY + 2, pageWidth - marginX - 52, footerY + 2);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(6.8);
  pdf.text(
    maestra?.nombre || `Docente ${instrumento.grado}`,
    pageWidth - marginX - 74,
    footerY + 5.5,
    { align: 'center' }
  );

  // Firma Dirección
  pdf.line(pageWidth - marginX - 46, footerY + 2, pageWidth - marginX, footerY + 2);
  pdf.text(
    plantel.nombreDirectora || 'Dirección',
    pageWidth - marginX - 23,
    footerY + 5.5,
    { align: 'center' }
  );

  pdf.save(buildInstrumentoPdfFilename(instrumento, seccionLabel));
}
