import {
  FpdfFontFamily,
  Orientation,
  PageConfig,
  PageMargins,
  PaperPreset,
  TableElement,
} from '../types/template';

export interface PaperPresetDefinition {
  id: PaperPreset;
  label: string;
  shortLabel: string;
  widthMm: number;
  heightMm: number;
  note: string;
}

export const DEFAULT_PAPER_PRESET: PaperPreset = 'a4';

export const PAPER_PRESETS: Record<PaperPreset, PaperPresetDefinition> = {
  a4: {
    id: 'a4',
    label: 'A4 (Predeterminado)',
    shortLabel: 'A4',
    widthMm: 210.0,
    heightMm: 297.0,
    note: '210.0 × 297.0 mm',
  },
  carta: {
    id: 'carta',
    label: 'Carta (US Letter)',
    shortLabel: 'Carta',
    widthMm: 215.9,
    heightMm: 279.4,
    note: '215.9 × 279.4 mm',
  },
  oficio: {
    id: 'oficio',
    label: 'Oficio (US Legal)',
    shortLabel: 'Oficio',
    widthMm: 215.9,
    heightMm: 355.6,
    note: '215.9 × 355.6 mm',
  },
  oficio_mx: {
    id: 'oficio_mx',
    label: 'Oficio Estándar (Latam)',
    shortLabel: 'Oficio Latam',
    widthMm: 215.9,
    heightMm: 340.0,
    note: '215.9 × 340.0 mm',
  },
  a3: {
    id: 'a3',
    label: 'A3 (Doble A4)',
    shortLabel: 'A3',
    widthMm: 297.0,
    heightMm: 420.0,
    note: '297.0 × 420.0 mm',
  },
  a5: {
    id: 'a5',
    label: 'A5 (Media A4)',
    shortLabel: 'A5',
    widthMm: 148.0,
    heightMm: 210.0,
    note: '148.0 × 210.0 mm',
  },
  b5: {
    id: 'b5',
    label: 'B5 (ISO)',
    shortLabel: 'B5',
    widthMm: 176.0,
    heightMm: 250.0,
    note: '176.0 × 250.0 mm',
  },
  media_carta: {
    id: 'media_carta',
    label: 'Media Carta (Half Letter)',
    shortLabel: 'Media Carta',
    widthMm: 139.7,
    heightMm: 215.9,
    note: '139.7 × 215.9 mm',
  },
  tabloide: {
    id: 'tabloide',
    label: 'Tabloide / Doble Carta',
    shortLabel: 'Tabloide',
    widthMm: 279.4,
    heightMm: 431.8,
    note: '279.4 × 431.8 mm',
  },
  ejecutivo: {
    id: 'ejecutivo',
    label: 'Ejecutivo (Executive)',
    shortLabel: 'Ejecutivo',
    widthMm: 184.2,
    heightMm: 266.7,
    note: '184.2 × 266.7 mm',
  },
  personalizado: {
    id: 'personalizado',
    label: 'Personalizado',
    shortLabel: 'Personalizado',
    widthMm: 210.0,
    heightMm: 297.0,
    note: 'Medidas en mm',
  },
};

export interface MarginPresetDefinition {
  id: string;
  label: string;
  description: string;
  margins: PageMargins;
}

export const MARGIN_PRESETS: MarginPresetDefinition[] = [
  {
    id: 'estandar',
    label: 'Estándar (15 mm)',
    description: '15 × 15 × 15 × 15 mm',
    margins: { top: 15, right: 15, bottom: 15, left: 15 },
  },
  {
    id: 'normal',
    label: 'Normal (20 mm)',
    description: '20 × 20 × 20 × 20 mm',
    margins: { top: 20, right: 20, bottom: 20, left: 20 },
  },
  {
    id: 'boleta',
    label: 'Compacto / Boleta',
    description: 'Sup 12 · Inf 14 · Lat 15 mm',
    margins: { top: 12, right: 15, bottom: 14, left: 15 },
  },
  {
    id: 'estrecho',
    label: 'Estrecho (10 mm)',
    description: '10 × 10 × 10 × 10 mm',
    margins: { top: 10, right: 10, bottom: 10, left: 10 },
  },
  {
    id: 'moderado',
    label: 'Moderado',
    description: 'Sup/Inf 25.4 · Lat 19.1 mm',
    margins: { top: 25.4, right: 19.1, bottom: 25.4, left: 19.1 },
  },
  {
    id: 'ancho',
    label: 'Ancho',
    description: 'Sup/Inf 25 · Lat 35 mm',
    margins: { top: 25, right: 35, bottom: 25, left: 35 },
  },
];

export function marginsEqual(a: PageMargins, b: PageMargins): boolean {
  return (
    Math.abs(a.top - b.top) < 0.05 &&
    Math.abs(a.right - b.right) < 0.05 &&
    Math.abs(a.bottom - b.bottom) < 0.05 &&
    Math.abs(a.left - b.left) < 0.05
  );
}

export function getTableCellWidthMm(
  table: TableElement,
  rowIndex: number,
  colIndex: number
): number {
  return table.cells[rowIndex]?.[colIndex]?.widthMm ?? table.columnWidthsMm[colIndex] ?? 30;
}

export function getTableRowWidthMm(table: TableElement, rowIndex: number): number {
  const row = table.cells[rowIndex] ?? [];
  return row.reduce(
    (sum, cell, cIdx) => sum + (cell.widthMm ?? table.columnWidthsMm[cIdx] ?? 30),
    0
  );
}

export function getTableTotalWidthMm(table: TableElement): number {
  const colSum = table.columnWidthsMm.reduce((acc, w) => acc + w, 0);
  const maxRow = table.cells.reduce(
    (maxW, _row, rIdx) => Math.max(maxW, getTableRowWidthMm(table, rIdx)),
    0
  );
  return Math.max(colSum, maxRow);
}

export function getTableBodyHeightMm(table: TableElement): number {
  return table.rowHeightsMm.reduce((acc, h) => acc + h, 0);
}

export function getElementVisualHeightMm(
  el: { type: string; heightMm: number; rowHeightsMm?: number[]; footerRowLabel?: string; footerRowHeightMm?: number }
): number {
  if (el.type === 'table') {
    const bodyH = el.rowHeightsMm
      ? el.rowHeightsMm.reduce((acc, h) => acc + h, 0)
      : el.heightMm;
    const footerH = el.footerRowLabel ? el.footerRowHeightMm ?? 14 : 0;
    return bodyH + footerH;
  }
  return el.heightMm;
}

function fitWidthsToTarget(widths: number[], targetTotal: number, minEach = 4): number[] {
  if (widths.length === 0) return [];
  const safeTarget = Math.max(minEach * widths.length, targetTotal);
  const currentSum = widths.reduce((a, b) => a + b, 0) || widths.length * 20;
  const scale = safeTarget / currentSum;
  const scaled = widths.map((w) => Math.max(minEach, roundMm(w * scale)));
  const scaledSum = scaled.reduce((a, b) => a + b, 0);
  const diff = roundMm(safeTarget - scaledSum);
  if (Math.abs(diff) > 0.01) {
    // Adjust largest column so rounding error never causes misalignment
    let targetIdx = 0;
    for (let i = 1; i < scaled.length; i++) {
      if (scaled[i] > scaled[targetIdx]) targetIdx = i;
    }
    scaled[targetIdx] = Math.max(minEach, roundMm(scaled[targetIdx] + diff));
  }
  return scaled;
}

export function scaleTableWidthMm(
  table: TableElement,
  targetWidthMm: number
): Pick<TableElement, 'columnWidthsMm' | 'cells' | 'widthMm'> {
  const safeTarget = Math.max(4 * Math.max(1, table.columnWidthsMm.length), targetWidthMm);
  const nextColWidths = fitWidthsToTarget(table.columnWidthsMm, safeTarget, 4);
  const currentColSum = table.columnWidthsMm.reduce((a, b) => a + b, 0) || 1;
  const scale = safeTarget / currentColSum;

  const nextCells = table.cells.map((row) => {
    const hasCustom = row.some((c) => typeof c.widthMm === 'number');
    if (!hasCustom) return row;
    const rowWidths = row.map((c, cIdx) => c.widthMm ?? table.columnWidthsMm[cIdx] ?? 20);
    const currentRowSum = rowWidths.reduce((a, b) => a + b, 0) || currentColSum;
    const rowTarget = roundMm(currentRowSum * scale);
    const fittedRow = fitWidthsToTarget(rowWidths, rowTarget, 4);
    return row.map((c, cIdx) =>
      typeof c.widthMm === 'number' ? { ...c, widthMm: fittedRow[cIdx] } : c
    );
  });

  const nextTable: TableElement = {
    ...table,
    columnWidthsMm: nextColWidths,
    cells: nextCells,
  };
  return {
    columnWidthsMm: nextColWidths,
    cells: nextCells,
    widthMm: roundMm(getTableTotalWidthMm(nextTable)),
  };
}

export function scaleTableHeightMm(
  table: TableElement,
  targetBodyHeightMm: number
): Pick<TableElement, 'rowHeightsMm' | 'heightMm'> {
  const nextRowHeights = fitWidthsToTarget(table.rowHeightsMm, targetBodyHeightMm, 4);
  return {
    rowHeightsMm: nextRowHeights,
    heightMm: roundMm(nextRowHeights.reduce((a, b) => a + b, 0)),
  };
}

export function squareTableRows(
  table: TableElement,
  targetWidthMm?: number
): Pick<TableElement, 'columnWidthsMm' | 'cells' | 'widthMm'> {
  const baseWidth =
    typeof targetWidthMm === 'number'
      ? targetWidthMm
      : table.columnWidthsMm.reduce((a, b) => a + b, 0);
  const nextColWidths = fitWidthsToTarget(table.columnWidthsMm, baseWidth, 4);
  const nextCells = table.cells.map((row) =>
    row.map((cell) => {
      if (cell.widthMm === undefined) return cell;
      const { widthMm: _removed, ...rest } = cell;
      return rest;
    })
  );
  return {
    columnWidthsMm: nextColWidths,
    cells: nextCells,
    widthMm: roundMm(nextColWidths.reduce((a, b) => a + b, 0)),
  };
}

export function distributeTableColumnsEvenly(
  table: TableElement,
  targetWidthMm?: number
): Pick<TableElement, 'columnWidthsMm' | 'cells' | 'widthMm'> {
  const count = Math.max(1, table.columnWidthsMm.length);
  const total =
    typeof targetWidthMm === 'number'
      ? targetWidthMm
      : getTableTotalWidthMm(table);
  const equalWidths = Array.from({ length: count }, () => total / count);
  const nextColWidths = fitWidthsToTarget(equalWidths, total, 4);
  const nextCells = table.cells.map((row) =>
    row.map((cell) => {
      if (cell.widthMm === undefined) return cell;
      const { widthMm: _removed, ...rest } = cell;
      return rest;
    })
  );
  return {
    columnWidthsMm: nextColWidths,
    cells: nextCells,
    widthMm: roundMm(nextColWidths.reduce((a, b) => a + b, 0)),
  };
}

export function getTableRowMisalignmentInfo(table: TableElement): {
  isSquared: boolean;
  colSumMm: number;
  rowWidths: number[];
  mismatchedRows: Array<{ rowIndex: number; widthMm: number }>;
} {
  const colSumMm = roundMm(table.columnWidthsMm.reduce((a, b) => a + b, 0));
  const rowWidths = table.cells.map((_r, rIdx) => roundMm(getTableRowWidthMm(table, rIdx)));
  const mismatchedRows: Array<{ rowIndex: number; widthMm: number }> = [];
  rowWidths.forEach((rw, idx) => {
    if (Math.abs(rw - colSumMm) > 0.15) {
      mismatchedRows.push({ rowIndex: idx, widthMm: rw });
    }
  });
  return {
    isSquared: mismatchedRows.length === 0,
    colSumMm,
    rowWidths,
    mismatchedRows,
  };
}

export function isTableDisordered(table: TableElement, page: PageConfig): boolean {
  const misalign = getTableRowMisalignmentInfo(table);
  if (!misalign.isSquared) return true;

  const { widthMm } = getPageDimensionsMm(page);
  const totalW = getTableTotalWidthMm(table);
  if (table.xMm < page.margins.left - 0.5 || table.xMm + totalW > widthMm - page.margins.right + 0.5) {
    return true;
  }

  if (table.rowHeightsMm.length !== table.cells.length) return true;
  if (table.rowHeightsMm.some((h) => h < 5.5)) return true;

  const isLiteralMatrix =
    table.id === 'bol_tabla_indicadores' || table.dynamicMode === 'literal_matrix';
  if (isLiteralMatrix && table.columnWidthsMm.length === 5) {
    const narrowLiteral = table.columnWidthsMm
      .slice(1)
      .some((w) => w < 17);
    if (narrowLiteral) return true;
    const hasXMark = table.cells.some((row, rIdx) =>
      row.some((cell, cIdx) => rIdx > 0 && cIdx > 0 && cell.content.trim().toUpperCase() === 'X')
    );
    if (hasXMark) return true;
  }

  return false;
}

export function repairDisorderedTable(
  table: TableElement,
  page: PageConfig
): Partial<TableElement> {
  const { widthMm: pageWidthMm } = getPageDimensionsMm(page);
  const usableWidthMm = roundMm(
    Math.max(20, pageWidthMm - page.margins.left - page.margins.right)
  );
  const colCount = Math.max(
    1,
    table.columnWidthsMm.length || table.cells[0]?.length || 1
  );
  const isLiteralMatrix =
    table.id === 'bol_tabla_indicadores' || table.dynamicMode === 'literal_matrix';

  let nextColWidths: number[];
  let nextX = table.xMm;

  if (isLiteralMatrix && colCount === 5) {
    // Clean, balanced 5-col layout for INDICADORES | INICIADO | EN PROCESO | ALCANZADO | DESTACADO
    nextColWidths = fitWidthsToTarget([102, 18.5, 20.5, 19.5, 19.5], usableWidthMm, 8);
    nextX = roundMm(page.margins.left);
  } else {
    const rawCols = Array.from({ length: colCount }, (_, idx) =>
      Math.max(6, table.columnWidthsMm[idx] ?? 20)
    );
    const rawSum = rawCols.reduce((a, b) => a + b, 0);
    const targetTotal =
      rawSum > usableWidthMm ? usableWidthMm : roundMm(rawSum);
    nextColWidths = fitWidthsToTarget(rawCols, targetTotal, 6);

    const newSum = nextColWidths.reduce((a, b) => a + b, 0);
    if (nextX < page.margins.left) {
      nextX = roundMm(page.margins.left);
    } else if (nextX + newSum > pageWidthMm - page.margins.right) {
      nextX = roundMm(Math.max(page.margins.left, pageWidthMm - page.margins.right - newSum));
    }
  }

  const nextCells = table.cells.map((row, rIdx) =>
    row.map((cell, cIdx) => {
      const { widthMm: _removed, ...cleanCell } = cell;
      if (!isLiteralMatrix) return cleanCell;

      if (rIdx === 0) {
        const normalizedHeaderContent =
          cIdx > 0 && /^EN\s*\n\s*PROCESO$/i.test(cleanCell.content.trim())
            ? 'EN PROCESO'
            : cleanCell.content;
        return {
          ...cleanCell,
          content: normalizedHeaderContent,
          textStyle: {
            ...cleanCell.textStyle,
            bold: true,
            align: 'C' as const,
            ...(cIdx > 0
              ? {
                  fontSizePt: Math.min(cleanCell.textStyle.fontSizePt, 6.5),
                  lineHeightMm: Math.min(cleanCell.textStyle.lineHeightMm, 3.1),
                }
              : {}),
          },
        };
      }

      if (cIdx > 0) {
        const trimmed = cleanCell.content.trim().toUpperCase();
        return {
          ...cleanCell,
          content: trimmed === 'X' ? '✓' : cleanCell.content,
          textStyle: {
            ...cleanCell.textStyle,
            bold: true,
            align: 'C' as const,
          },
        };
      }

      return cleanCell;
    })
  );

  const nextRowHeights = table.cells.map((_, rIdx) => {
    const current = table.rowHeightsMm[rIdx] ?? 8;
    if (isLiteralMatrix && rIdx === 0) return Math.max(9, roundMm(current));
    return Math.max(isLiteralMatrix ? 8 : 6, roundMm(current));
  });

  const totalW = roundMm(nextColWidths.reduce((a, b) => a + b, 0));
  const totalH = roundMm(nextRowHeights.reduce((a, b) => a + b, 0));

  return {
    xMm: roundMm(nextX),
    columnWidthsMm: nextColWidths,
    rowHeightsMm: nextRowHeights,
    cells: nextCells,
    widthMm: totalW,
    heightMm: totalH,
    ...(isLiteralMatrix
      ? {
          cellPaddingMm: Math.min(1.5, Math.max(0.8, roundMm(table.cellPaddingMm || 1.2))),
        }
      : {}),
  };
}

export function getPageDimensionsMm(page: PageConfig): { widthMm: number; heightMm: number } {
  const presetDef = PAPER_PRESETS[page.preset] ?? PAPER_PRESETS.a4;
  const baseWidth =
    page.preset === 'personalizado'
      ? Math.max(50, page.customWidthMm)
      : presetDef.widthMm;
  const baseHeight =
    page.preset === 'personalizado'
      ? Math.max(50, page.customHeightMm)
      : presetDef.heightMm;

  if (page.orientation === 'landscape') {
    return { widthMm: baseHeight, heightMm: baseWidth };
  }
  return { widthMm: baseWidth, heightMm: baseHeight };
}

// 1 inch = 25.4 mm, standard CSS 96 dpi => 1 mm = 96 / 25.4 ≈ 3.779527559 px
export const MM_TO_PX_BASE = 96 / 25.4;

export function mmToPx(mm: number, zoom = 1): number {
  return mm * MM_TO_PX_BASE * zoom;
}

export function pxToMm(px: number, zoom = 1): number {
  return px / (MM_TO_PX_BASE * zoom);
}

export function ptToPx(pt: number, zoom = 1): number {
  return (pt * 96 / 72) * zoom;
}

export function roundMm(value: number): number {
  return Math.round(value * 10) / 10;
}

export function mapFpdfFontToCss(family: FpdfFontFamily): string {
  switch (family) {
    case 'Times':
      return '"Times New Roman", Times, Georgia, serif';
    case 'Courier':
      return '"Courier New", Courier, "JetBrains Mono", monospace';
    case 'Arial':
    default:
      return 'Arial, Helvetica, "Plus Jakarta Sans", sans-serif';
  }
}

export function extractDynamicFieldsFromElements(
  elements: Array<{
    type: string;
    content?: string;
    phpPathOverride?: string;
    footerRowValueKey?: string;
    cells?: Array<Array<{ content: string }>>;
  }>
): string[] {
  const found = new Set<string>();
  const regex = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;

  const scan = (str?: string) => {
    if (!str) return;
    let match: RegExpExecArray | null;
    regex.lastIndex = 0;
    while ((match = regex.exec(str)) !== null) {
      found.add(match[1]);
    }
  };

  for (const el of elements) {
    if (el.type === 'text') {
      scan(el.content);
    } else if (el.type === 'image') {
      scan(el.phpPathOverride);
    } else if (el.type === 'table') {
      if (el.footerRowValueKey) {
        found.add(el.footerRowValueKey);
      }
      if (el.cells) {
        for (const row of el.cells) {
          for (const cell of row) {
            scan(cell.content);
          }
        }
      }
    }
  }

  return Array.from(found);
}

export function interpolateSampleText(
  text: string,
  sampleData: Record<string, string>,
  previewWithData: boolean
): string {
  if (!previewWithData) return text;
  return text.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (full, key: string) => {
    if (Object.prototype.hasOwnProperty.call(sampleData, key)) {
      return sampleData[key] ?? '';
    }
    return full;
  });
}

export function getOrientationLabel(orientation: Orientation): string {
  return orientation === 'portrait' ? 'Vertical' : 'Horizontal';
}
