import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import {
  BoletaInforme,
  ConfiguracionPlantel,
  Estudiante,
  GradoEscolar,
  IndicadorVineta,
  compareEstudiantesByGradoAndName,
  normalizeIndicadorVineta,
} from '../types/school';
import {
  FpdfFontFamily,
  TableCell,
  TableElement,
  TemplateDocument,
  TextElement,
  TextStyle,
} from '../types/template';
import { buildBoletaSampleMap } from './boletaMapper';
import {
  getElementVisualHeightMm,
  getPageDimensionsMm,
  getTableBodyHeightMm,
  getTableCellWidthMm,
  getTableTotalWidthMm,
  interpolateSampleText,
} from './paperSizes';

function hexToRgb(hex: string | null | undefined): [number, number, number] {
  if (!hex) return [0, 0, 0];
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 0,
      parseInt(clean[1] + clean[1], 16) || 0,
      parseInt(clean[2] + clean[2], 16) || 0,
    ];
  }
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16) || 0,
      parseInt(clean.slice(2, 4), 16) || 0,
      parseInt(clean.slice(4, 6), 16) || 0,
    ];
  }
  return [0, 0, 0];
}

function mapFont(family: FpdfFontFamily): string {
  switch (family) {
    case 'Times':
      return 'times';
    case 'Courier':
      return 'courier';
    case 'Arial':
    default:
      return 'helvetica';
  }
}

function mapFontStyle(style: TextStyle): string {
  if (style.bold && style.italic) return 'bolditalic';
  if (style.bold) return 'bold';
  if (style.italic) return 'italic';
  return 'normal';
}

function drawAlignedTextBlock(
  pdf: jsPDF,
  text: string,
  x: number,
  y: number,
  w: number,
  style: TextStyle,
  verticalCenterInHeight?: number,
  singleLine = false
): void {
  pdf.setFont(mapFont(style.fontFamily), mapFontStyle(style));
  let effectiveFontSize = style.fontSizePt;
  pdf.setFontSize(effectiveFontSize);
  const [tr, tg, tb] = hexToRgb(style.color);
  pdf.setTextColor(tr, tg, tb);

  const normalizedText = text.replace(/\r\n/g, '\n');
  let wrappedLines: string[];
  if (singleLine && !normalizedText.includes('\n')) {
    const cleanOneLine = normalizedText.trim();
    const maxW = Math.max(2, w);
    const measured = cleanOneLine ? pdf.getTextWidth(cleanOneLine) : 0;
    if (measured > maxW && measured > 0) {
      effectiveFontSize = Math.max(4.5, style.fontSizePt * (maxW / measured) * 0.98);
      pdf.setFontSize(effectiveFontSize);
    }
    wrappedLines = [cleanOneLine];
  } else {
    const paragraphs = normalizedText.split('\n');
    wrappedLines = [];
    for (const para of paragraphs) {
      if (para === '') {
        wrappedLines.push('');
        continue;
      }
      const split = pdf.splitTextToSize(para, Math.max(2, w)) as string[];
      wrappedLines.push(...split);
    }
  }

  let cursorY = y;
  if (verticalCenterInHeight && wrappedLines.length > 0) {
    const totalTextH = wrappedLines.length * style.lineHeightMm;
    if (verticalCenterInHeight > totalTextH) {
      cursorY = y + (verticalCenterInHeight - totalTextH) / 2;
    }
  }

  for (const line of wrappedLines) {
    if (line === '') {
      cursorY += style.lineHeightMm;
      continue;
    }
    let drawX = x;
    let alignOpt: 'left' | 'center' | 'right' | 'justify' = 'left';
    if (style.align === 'C') {
      drawX = x + w / 2;
      alignOpt = 'center';
    } else if (style.align === 'R') {
      drawX = x + w;
      alignOpt = 'right';
    } else if (style.align === 'J') {
      alignOpt = 'justify';
    }

    pdf.text(line, drawX, cursorY, {
      baseline: 'top',
      align: alignOpt,
      maxWidth: alignOpt === 'justify' ? Math.max(2, w) : undefined,
    });

    if (style.underline) {
      const textWidth = pdf.getTextWidth(line);
      const lineY = cursorY + effectiveFontSize * 0.3527 * 0.96;
      let lineX = x;
      if (style.align === 'C') lineX = drawX - textWidth / 2;
      else if (style.align === 'R') lineX = drawX - textWidth;
      pdf.setDrawColor(tr, tg, tb);
      pdf.setLineWidth(0.22);
      pdf.line(lineX, lineY, lineX + textWidth, lineY);
    }

    cursorY += style.lineHeightMm;
  }
}

function drawVectorIndicatorMark(
  pdf: jsPDF,
  vineta: IndicadorVineta,
  cellX: number,
  cellY: number,
  cellW: number,
  cellH: number,
  colorHex: string,
  fontSizePt: number
): void {
  const [tr, tg, tb] = hexToRgb(colorHex);
  const s = Math.max(1.8, fontSizePt * 0.28);
  const midX = cellX + cellW / 2;
  const midY = cellY + cellH / 2;

  if (vineta === 'square') {
    const sq = s * 0.96;
    pdf.setFillColor(tr, tg, tb);
    pdf.rect(midX - sq / 2, midY - sq / 2, sq, sq, 'F');
    return;
  }

  if (vineta === 'point') {
    const rad = s * 0.44;
    pdf.setFillColor(tr, tg, tb);
    pdf.circle(midX, midY, rad, 'F');
    return;
  }

  if (vineta === 'rombo') {
    const d = s * 0.62;
    pdf.setFillColor(tr, tg, tb);
    pdf.lines(
      [
        [d, d],
        [-d, d],
        [-d, -d],
      ],
      midX,
      midY - d,
      [1, 1],
      'F',
      true
    );
    return;
  }

  pdf.setDrawColor(tr, tg, tb);
  pdf.setLineWidth(Math.max(0.35, s * 0.18));
  pdf.setLineCap('round');
  pdf.setLineJoin('round');
  pdf.line(midX - s * 0.55, midY + s * 0.05, midX - s * 0.12, midY + s * 0.48);
  pdf.line(midX - s * 0.12, midY + s * 0.48, midX + s * 0.62, midY - s * 0.42);
  pdf.setLineCap('butt');
  pdf.setLineJoin('miter');
}

function renderBoletaPageSequence(
  pdf: jsPDF,
  template: TemplateDocument,
  plantel: ConfiguracionPlantel,
  estudiante: Estudiante,
  boleta: BoletaInforme
): void {
  const { widthMm, heightMm } = getPageDimensionsMm(template.page);
  const baseShort = Math.min(widthMm, heightMm);
  const baseLong = Math.max(widthMm, heightMm);
  const pageOrientation = template.page.orientation === 'landscape' ? 'l' : 'p';

  const sampleMap = buildBoletaSampleMap(plantel, estudiante, boleta);
  const pageBottomLimit = heightMm - Math.max(10, template.page.margins.bottom);

  const dynTable = template.elements.find(
    (e) => e.type === 'table' && e.dynamicRowsKey === 'indicadores'
  ) as TableElement | undefined;
  const dynTableBodyBottomMm = dynTable
    ? dynTable.yMm + Math.max(dynTable.heightMm, getTableBodyHeightMm(dynTable))
    : Infinity;
  const dynTableThresholdMm = dynTable ? dynTableBodyBottomMm - 2 : Infinity;
  const isBelowElement = (el: (typeof template.elements)[number]) =>
    Boolean(dynTable) && el.id !== dynTable?.id && el.yMm >= dynTableThresholdMm;

  const belowEls = template.elements.filter(isBelowElement);
  const minBelowYMm =
    belowEls.length > 0 ? Math.min(...belowEls.map((e) => e.yMm)) : Infinity;
  const designTableVisualBottomMm = dynTable
    ? dynTable.yMm + getElementVisualHeightMm(dynTable)
    : Infinity;
  const designGapMm =
    dynTable && Number.isFinite(minBelowYMm)
      ? Math.max(0, minBelowYMm - designTableVisualBottomMm)
      : 0;
  const belowBlockHeightMm =
    belowEls.length > 0 && Number.isFinite(minBelowYMm)
      ? Math.max(
          4,
          Math.max(...belowEls.map((e) => e.yMm + getElementVisualHeightMm(e))) -
            minBelowYMm
        )
      : 20;

  let belowShiftMm = 0;

  const orderedElements = dynTable
    ? [
        ...template.elements.filter((el) => !isBelowElement(el)),
        ...template.elements.filter((el) => isBelowElement(el)),
      ]
    : template.elements;

  for (const el of orderedElements) {
    const isBelowDynTable = isBelowElement(el);
    const effectiveY = el.yMm + (isBelowDynTable ? belowShiftMm : 0);

    if (el.type === 'text') {
      const t = el as TextElement;
      const hasFill = Boolean(t.appearance.fillColor);
      const hasBorder = t.appearance.borderWidthMm > 0;

      if (hasFill || hasBorder) {
        if (hasFill && t.appearance.fillColor) {
          const [fr, fg, fb] = hexToRgb(t.appearance.fillColor);
          pdf.setFillColor(fr, fg, fb);
        }
        if (hasBorder) {
          const [br, bg, bb] = hexToRgb(t.appearance.borderColor);
          pdf.setDrawColor(br, bg, bb);
          pdf.setLineWidth(t.appearance.borderWidthMm);
        }
        const mode = hasFill && hasBorder ? 'FD' : hasFill ? 'F' : 'S';
        pdf.rect(t.xMm, effectiveY, t.widthMm, t.heightMm, mode);
      }

      const content = interpolateSampleText(t.content, sampleMap, true);
      const pad = Math.max(0, t.appearance.paddingMm);
      drawAlignedTextBlock(
        pdf,
        content,
        t.xMm + pad,
        effectiveY + pad,
        Math.max(2, t.widthMm - pad * 2),
        t.textStyle
      );
    } else if (el.type === 'image') {
      if (el.src && el.src.startsWith('data:image/')) {
        const format = el.src.includes('image/png') ? 'PNG' : 'JPEG';
        try {
          pdf.addImage(el.src, format, el.xMm, effectiveY, el.widthMm, el.heightMm);
        } catch {
          // Skip invalid image bytes cleanly
        }
      }
      if (el.borderWidthMm > 0) {
        const [br, bg, bb] = hexToRgb(el.borderColor);
        pdf.setDrawColor(br, bg, bb);
        pdf.setLineWidth(el.borderWidthMm);
        pdf.rect(el.xMm, effectiveY, el.widthMm, el.heightMm, 'S');
      }
    } else if (el.type === 'line') {
      const [sr, sg, sb] = hexToRgb(el.strokeColor);
      pdf.setDrawColor(sr, sg, sb);
      pdf.setLineWidth(Math.max(0.1, el.strokeWidthMm));
      pdf.line(el.xMm, effectiveY, el.xMm + el.widthMm, effectiveY);
    } else if (el.type === 'rect') {
      const hasFill = Boolean(el.fillColor);
      const hasStroke = el.strokeWidthMm > 0;
      if (hasFill && el.fillColor) {
        const [fr, fg, fb] = hexToRgb(el.fillColor);
        pdf.setFillColor(fr, fg, fb);
      }
      if (hasStroke) {
        const [sr, sg, sb] = hexToRgb(el.strokeColor);
        pdf.setDrawColor(sr, sg, sb);
        pdf.setLineWidth(el.strokeWidthMm);
      }
      if (hasFill || hasStroke) {
        const mode = hasFill && hasStroke ? 'FD' : hasFill ? 'F' : 'S';
        pdf.rect(el.xMm, effectiveY, el.widthMm, el.heightMm, mode);
      }
    } else if (el.type === 'table') {
      const tbl = el as TableElement;
      const pad = Math.max(0, tbl.cellPaddingMm);
      const isDynamic = tbl.dynamicRowsKey === 'indicadores' && tbl.cells.length >= 2;
      const isLiteralMatrix = tbl.dynamicMode === 'literal_matrix';

      interface RenderRow {
        sourceRowIndex: number;
        rowHeightMm: number;
        isHeader: boolean;
        cells: Array<{
          cell: TableCell;
          text: string;
          fillColor: string | null;
          markVineta?: IndicadorVineta;
        }>;
      }

      let rows: RenderRow[] = tbl.cells.map((row, rIdx) => ({
        sourceRowIndex: rIdx,
        rowHeightMm: tbl.rowHeightsMm[rIdx] ?? 8,
        isHeader: rIdx === 0,
        cells: row.map((cell) => ({
          cell,
          fillColor: cell.fillColor,
          text: interpolateSampleText(cell.content, sampleMap, true),
        })),
      }));

      if (isDynamic) {
        const headerRow = rows[0];
        const templateRow = tbl.cells[1];
        const baseH = tbl.rowHeightsMm[1] ?? 9;

        const dynamicRows: RenderRow[] = boleta.indicadores.map((ind, idx) => {
          const resolvedVineta = normalizeIndicadorVineta(ind.vineta);
          const cells = templateRow.map((cell, cIdx) => {
            let text = '';
            let markVineta: IndicadorVineta | undefined;
            if (isLiteralMatrix) {
              if (cIdx === 0) text = ind.descripcion.replace(/[\r\n]+/g, ' ').trim();
              else if (cIdx === 1) {
                if (ind.nivel === 'Iniciado') markVineta = resolvedVineta;
              } else if (cIdx === 2) {
                if (ind.nivel === 'En proceso') markVineta = resolvedVineta;
              } else if (cIdx === 3) {
                if (ind.nivel === 'Alcanzado') markVineta = resolvedVineta;
              } else if (cIdx === 4) {
                if (ind.nivel === 'Destacado') markVineta = resolvedVineta;
              } else {
                text = interpolateSampleText(cell.content, sampleMap, true);
              }
            } else {
              if (cIdx === 0) text = ind.area;
              else if (cIdx === 1) text = ind.descripcion.replace(/[\r\n]+/g, ' ').trim();
              else if (cIdx === 2) text = ind.nivel || '—';
              else text = interpolateSampleText(cell.content, sampleMap, true);
            }
            return {
              cell,
              fillColor: isLiteralMatrix
                ? '#FFFFFF'
                : idx % 2 === 1
                  ? '#F8FAFC'
                  : cell.fillColor,
              text,
              markVineta,
            };
          });

          let neededH = baseH;
          cells.forEach((cObj, cIdx) => {
            const colW = tbl.columnWidthsMm[cIdx] ?? getTableCellWidthMm(tbl, 1, cIdx);
            pdf.setFont(
              mapFont(cObj.cell.textStyle.fontFamily),
              mapFontStyle(cObj.cell.textStyle)
            );
            pdf.setFontSize(cObj.cell.textStyle.fontSizePt);
            const lines = pdf.splitTextToSize(
              cObj.text || ' ',
              Math.max(2, colW - pad * 2)
            ) as string[];
            const hForCell = lines.length * cObj.cell.textStyle.lineHeightMm + pad * 2;
            if (hForCell > neededH) neededH = hForCell;
          });

          return { sourceRowIndex: 1, rowHeightMm: neededH, isHeader: false, cells };
        });

        rows = [headerRow, ...dynamicRows];
      }

      const drawTableHeaderRow = (headerRow: RenderRow, atY: number) => {
        let hx = tbl.xMm;
        for (let cIdx = 0; cIdx < headerRow.cells.length; cIdx++) {
          const colW = isDynamic
            ? tbl.columnWidthsMm[cIdx] ?? getTableCellWidthMm(tbl, 0, cIdx)
            : getTableCellWidthMm(tbl, 0, cIdx);
          const { cell, text, fillColor, markVineta } = headerRow.cells[cIdx];
          const hasFill = Boolean(fillColor);
          const hasBorder = tbl.borderWidthMm > 0;
          if (hasFill && fillColor) {
            const [fr, fg, fb] = hexToRgb(fillColor);
            pdf.setFillColor(fr, fg, fb);
          }
          if (hasBorder) {
            const [br, bg, bb] = hexToRgb(tbl.borderColor);
            pdf.setDrawColor(br, bg, bb);
            pdf.setLineWidth(tbl.borderWidthMm);
          }
          if (hasFill || hasBorder) {
            const mode = hasFill && hasBorder ? 'FD' : hasFill ? 'F' : 'S';
            pdf.rect(hx, atY, colW, headerRow.rowHeightMm, mode);
          }
          const resolvedHeaderMark =
            markVineta ?? (text.trim() === '✓' ? 'check' : undefined);
          if (resolvedHeaderMark) {
            drawVectorIndicatorMark(
              pdf,
              resolvedHeaderMark,
              hx,
              atY,
              colW,
              headerRow.rowHeightMm,
              cell.textStyle.color,
              cell.textStyle.fontSizePt
            );
          } else {
            drawAlignedTextBlock(
              pdf,
              text,
              hx + pad,
              atY + pad,
              Math.max(2, colW - pad * 2),
              cell.textStyle,
              isLiteralMatrix ? Math.max(0, headerRow.rowHeightMm - pad * 2) : undefined,
              isLiteralMatrix && cIdx > 0 && !text.includes('\n')
            );
          }
          hx += colW;
        }
        return atY + headerRow.rowHeightMm;
      };

      let cursorY = effectiveY;
      for (let rIdx = 0; rIdx < rows.length; rIdx++) {
        const row = rows[rIdx];
        if (isDynamic && rIdx > 0 && cursorY + row.rowHeightMm > pageBottomLimit) {
          pdf.addPage([baseShort, baseLong], pageOrientation);
          cursorY = Math.max(12, template.page.margins.top);
          cursorY = drawTableHeaderRow(rows[0], cursorY);
        }

        if (rIdx === 0 && isLiteralMatrix) {
          cursorY = drawTableHeaderRow(row, cursorY);
          continue;
        }

        let cursorX = tbl.xMm;
        for (let cIdx = 0; cIdx < row.cells.length; cIdx++) {
          const colW = isDynamic
            ? tbl.columnWidthsMm[cIdx] ??
              getTableCellWidthMm(tbl, row.sourceRowIndex, cIdx)
            : getTableCellWidthMm(tbl, row.sourceRowIndex, cIdx);
          const { cell, text, fillColor, markVineta } = row.cells[cIdx];
          const hasFill = Boolean(fillColor);
          const hasBorder = tbl.borderWidthMm > 0;

          if (hasFill && fillColor) {
            const [fr, fg, fb] = hexToRgb(fillColor);
            pdf.setFillColor(fr, fg, fb);
          }
          if (hasBorder) {
            const [br, bg, bb] = hexToRgb(tbl.borderColor);
            pdf.setDrawColor(br, bg, bb);
            pdf.setLineWidth(tbl.borderWidthMm);
          }
          if (hasFill || hasBorder) {
            const mode = hasFill && hasBorder ? 'FD' : hasFill ? 'F' : 'S';
            pdf.rect(cursorX, cursorY, colW, row.rowHeightMm, mode);
          }

          const resolvedCellMark =
            markVineta ?? (text.trim() === '✓' ? 'check' : undefined);
          if (resolvedCellMark) {
            drawVectorIndicatorMark(
              pdf,
              resolvedCellMark,
              cursorX,
              cursorY,
              colW,
              row.rowHeightMm,
              cell.textStyle.color,
              cell.textStyle.fontSizePt
            );
          } else {
            const shouldVertCenter =
              (isDynamic && isLiteralMatrix && cIdx > 0) ||
              (row.isHeader && isLiteralMatrix);

            drawAlignedTextBlock(
              pdf,
              text,
              cursorX + pad,
              cursorY + pad,
              Math.max(2, colW - pad * 2),
              cell.textStyle,
              shouldVertCenter ? Math.max(0, row.rowHeightMm - pad * 2) : undefined
            );
          }
          cursorX += colW;
        }
        cursorY += row.rowHeightMm;
      }

      // Attached spanned footer row (e.g. Recomendaciones:)
      if (tbl.footerRowLabel) {
        const totalW = isDynamic
          ? tbl.columnWidthsMm.reduce((acc, w) => acc + w, 0)
          : getTableTotalWidthMm(tbl);
        const footerVal = tbl.footerRowValueKey
          ? sampleMap[tbl.footerRowValueKey] ?? ''
          : '';
        const templateCellStyle = tbl.cells[1]?.[0]?.textStyle;
        const footerFontSizePt =
          tbl.footerRowFontSizePt ?? templateCellStyle?.fontSizePt ?? 8.5;
        const footerLineH = tbl.footerRowLineHeightMm ?? 4.0;
        const baseStyle: TextStyle = {
          fontFamily: templateCellStyle?.fontFamily ?? 'Arial',
          fontSizePt: footerFontSizePt,
          bold: false,
          italic: false,
          underline: false,
          color: templateCellStyle?.color ?? '#0F172A',
          align: 'L',
          lineHeightMm: footerLineH,
        };
        const normalizedFooterVal = footerVal.replace(/\r\n/g, '\n');
        const footerParagraphs = normalizedFooterVal ? normalizedFooterVal.split('\n') : [''];
        const firstParagraph = footerParagraphs[0] ?? '';
        const fullFooterFirstLine = firstParagraph
          ? `${tbl.footerRowLabel} ${firstParagraph}`
          : tbl.footerRowLabel;

        pdf.setFont(mapFont(baseStyle.fontFamily), 'normal');
        pdf.setFontSize(baseStyle.fontSizePt);
        const wrappedFirst = pdf.splitTextToSize(
          fullFooterFirstLine,
          Math.max(4, totalW - pad * 2)
        ) as string[];
        let totalWrappedLines = wrappedFirst.length;
        for (let pi = 1; pi < footerParagraphs.length; pi++) {
          const para = footerParagraphs[pi];
          if (para === '') {
            totalWrappedLines += 1;
          } else {
            const pLines = pdf.splitTextToSize(para, Math.max(4, totalW - pad * 2)) as string[];
            totalWrappedLines += pLines.length;
          }
        }
        const footerH = Math.max(
          tbl.footerRowHeightMm ?? 14,
          totalWrappedLines * footerLineH + pad * 2 + 2
        );

        if (cursorY + footerH > pageBottomLimit) {
          pdf.addPage([baseShort, baseLong], pageOrientation);
          cursorY = Math.max(12, template.page.margins.top);
        }

        if (tbl.borderWidthMm > 0) {
          const [br, bg, bb] = hexToRgb(tbl.borderColor);
          pdf.setDrawColor(br, bg, bb);
          pdf.setLineWidth(tbl.borderWidthMm);
          pdf.setFillColor(255, 255, 255);
          pdf.rect(tbl.xMm, cursorY, totalW, footerH, 'FD');
        }

        const labelText = `${tbl.footerRowLabel} `;
        const [tr, tg, tb] = hexToRgb(baseStyle.color);
        pdf.setTextColor(tr, tg, tb);
        pdf.setFont(mapFont(baseStyle.fontFamily), 'bold');
        pdf.setFontSize(baseStyle.fontSizePt);
        pdf.text(tbl.footerRowLabel, tbl.xMm + pad, cursorY + pad, {
          baseline: 'top',
        });

        if (normalizedFooterVal) {
          const labelW = pdf.getTextWidth(labelText);
          pdf.setFont(mapFont(baseStyle.fontFamily), 'normal');
          const firstAvail = Math.max(10, totalW - pad * 2 - labelW);
          const firstLineParts = firstParagraph
            ? (pdf.splitTextToSize(firstParagraph, firstAvail) as string[])
            : [''];
          const firstChunk = firstLineParts[0] ?? '';
          if (firstChunk) {
            pdf.text(firstChunk, tbl.xMm + pad + labelW, cursorY + pad, {
              baseline: 'top',
            });
          }
          const restOfFirst = firstParagraph.slice(firstChunk.length).trimStart();
          const remainingLines = [
            ...(restOfFirst ? [restOfFirst] : []),
            ...footerParagraphs.slice(1),
          ].join('\n');
          if (remainingLines) {
            drawAlignedTextBlock(
              pdf,
              remainingLines,
              tbl.xMm + pad,
              cursorY + pad + footerLineH,
              Math.max(4, totalW - pad * 2),
              { ...baseStyle, bold: false, lineHeightMm: footerLineH }
            );
          }
        }
        cursorY += footerH;
      }

      if (isDynamic && Number.isFinite(minBelowYMm)) {
        const neededBelowTop = cursorY + designGapMm;
        if (neededBelowTop + belowBlockHeightMm > pageBottomLimit) {
          pdf.addPage([baseShort, baseLong], pageOrientation);
          belowShiftMm = Math.max(12, template.page.margins.top) - minBelowYMm;
        } else {
          belowShiftMm = neededBelowTop - minBelowYMm;
        }
      }
    }
  }
}

export function buildBoletaPdfDocument(
  template: TemplateDocument,
  plantel: ConfiguracionPlantel,
  estudiante: Estudiante,
  boleta: BoletaInforme
): jsPDF {
  const { widthMm, heightMm } = getPageDimensionsMm(template.page);
  const baseShort = Math.min(widthMm, heightMm);
  const baseLong = Math.max(widthMm, heightMm);
  const pageOrientation = template.page.orientation === 'landscape' ? 'l' : 'p';

  const pdf = new jsPDF({
    orientation: pageOrientation,
    unit: 'mm',
    format: [baseShort, baseLong],
  });

  renderBoletaPageSequence(pdf, template, plantel, estudiante, boleta);
  return pdf;
}

function sanitizePdfSegment(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

export function buildBoletaPdfFilename(estudiante: Estudiante): string {
  const clean = sanitizePdfSegment(`${estudiante.nombres}_${estudiante.apellidos}`);
  return `Boleta_${clean || 'Estudiante'}.pdf`;
}

export function downloadBoletaPdf(
  template: TemplateDocument,
  plantel: ConfiguracionPlantel,
  estudiante: Estudiante,
  boleta: BoletaInforme
): string {
  const pdf = buildBoletaPdfDocument(template, plantel, estudiante, boleta);
  const fileName = buildBoletaPdfFilename(estudiante);
  pdf.save(fileName);
  return fileName;
}

export function getBoletaPdfBlob(
  template: TemplateDocument,
  plantel: ConfiguracionPlantel,
  estudiante: Estudiante,
  boleta: BoletaInforme
): Blob {
  const pdf = buildBoletaPdfDocument(template, plantel, estudiante, boleta);
  return pdf.output('blob');
}

export interface BatchBoletaPdfEntry {
  estudiante: Estudiante;
  boleta: BoletaInforme;
}

const ORDERED_GRADE_ZIP_FOLDERS: Record<GradoEscolar, string> = {
  '1er Nivel': '01 - Educacion Inicial/01 - 1er Nivel/',
  '2do Nivel': '01 - Educacion Inicial/02 - 2do Nivel/',
  '3er Nivel': '01 - Educacion Inicial/03 - 3er Nivel/',
  '1er Grado': '02 - 1er Grado/',
  '2do Grado': '03 - 2do Grado/',
  '3er Grado': '04 - 3er Grado/',
  '4to Grado': '05 - 4to Grado/',
  '5to Grado': '06 - 5to Grado/',
  '6to Grado': '07 - 6to Grado/',
};

export function getOrderedGradeFolderPath(grado: GradoEscolar): string {
  return (
    ORDERED_GRADE_ZIP_FOLDERS[grado] ??
    `${sanitizePdfSegment(grado) || 'Grado'}/`
  );
}

export async function downloadBatchBoletasCombinedPdf(
  template: TemplateDocument,
  plantel: ConfiguracionPlantel,
  entries: BatchBoletaPdfEntry[],
  scopeLabel: string,
  onProgress?: (current: number, total: number) => void
): Promise<string> {
  if (entries.length === 0) {
    throw new Error('No hay boletas disponibles para descargar en este alcance.');
  }

  const orderedEntries = [...entries].sort((a, b) =>
    compareEstudiantesByGradoAndName(a.estudiante, b.estudiante)
  );

  const { widthMm, heightMm } = getPageDimensionsMm(template.page);
  const baseShort = Math.min(widthMm, heightMm);
  const baseLong = Math.max(widthMm, heightMm);
  const pageOrientation = template.page.orientation === 'landscape' ? 'l' : 'p';

  const pdf = new jsPDF({
    orientation: pageOrientation,
    unit: 'mm',
    format: [baseShort, baseLong],
  });

  const total = orderedEntries.length;
  for (let idx = 0; idx < total; idx++) {
    const entry = orderedEntries[idx];
    if (idx > 0) {
      pdf.addPage([baseShort, baseLong], pageOrientation);
    }
    renderBoletaPageSequence(
      pdf,
      template,
      plantel,
      entry.estudiante,
      entry.boleta
    );
    onProgress?.(idx + 1, total);
    if ((idx + 1) % 8 === 0 && idx + 1 < total) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  const cleanScope = sanitizePdfSegment(scopeLabel) || 'Boletas';
  const fileName = `Boletas_${cleanScope}.pdf`;
  pdf.save(fileName);
  return fileName;
}

export async function downloadBatchBoletasZip(
  template: TemplateDocument,
  plantel: ConfiguracionPlantel,
  entries: BatchBoletaPdfEntry[],
  scopeLabel: string,
  groupByGradeFolder: boolean,
  onProgress?: (current: number, total: number) => void
): Promise<string> {
  if (entries.length === 0) {
    throw new Error('No hay boletas disponibles para descargar en este alcance.');
  }

  const orderedEntries = [...entries].sort((a, b) =>
    compareEstudiantesByGradoAndName(a.estudiante, b.estudiante)
  );

  const zip = new JSZip();
  const usedPaths = new Set<string>();
  const total = orderedEntries.length;

  for (let idx = 0; idx < total; idx++) {
    const { estudiante, boleta } = orderedEntries[idx];
    const pdf = buildBoletaPdfDocument(template, plantel, estudiante, boleta);
    const arrayBuffer = pdf.output('arraybuffer');

    const baseFile = buildBoletaPdfFilename(estudiante);
    const gradeFolder = groupByGradeFolder
      ? getOrderedGradeFolderPath(estudiante.grado)
      : '';

    let candidatePath = `${gradeFolder}${baseFile}`;
    if (usedPaths.has(candidatePath.toLowerCase())) {
      const stem = baseFile.replace(/\.pdf$/i, '');
      let suffix = 2;
      while (usedPaths.has(`${gradeFolder}${stem}_${suffix}.pdf`.toLowerCase())) {
        suffix += 1;
      }
      candidatePath = `${gradeFolder}${stem}_${suffix}.pdf`;
    }
    usedPaths.add(candidatePath.toLowerCase());
    zip.file(candidatePath, arrayBuffer);

    onProgress?.(idx + 1, total);
    if ((idx + 1) % 6 === 0 && idx + 1 < total) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const cleanScope = sanitizePdfSegment(scopeLabel) || 'Boletas';
  const zipFileName = `Boletas_${cleanScope}.zip`;
  const url = URL.createObjectURL(zipBlob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = zipFileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
  return zipFileName;
}
