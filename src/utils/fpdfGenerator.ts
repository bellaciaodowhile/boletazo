import {
  CanvasElement,
  ImageElement,
  ShapeElement,
  TableCell,
  TableElement,
  TemplateDocument,
  TextElement,
  TextStyle,
} from '../types/template';
import {
  PAPER_PRESETS,
  extractDynamicFieldsFromElements,
  getElementVisualHeightMm,
  getPageDimensionsMm,
  getTableBodyHeightMm,
  getTableCellWidthMm,
} from './paperSizes';

function hexToRgbTuple(hex: string | null | undefined): [number, number, number] {
  if (!hex) return [0, 0, 0];
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [isNaN(r) ? 0 : r, isNaN(g) ? 0 : g, isNaN(b) ? 0 : b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return [isNaN(r) ? 0 : r, isNaN(g) ? 0 : g, isNaN(b) ? 0 : b];
  }
  return [0, 0, 0];
}

function phpString(value: string): string {
  const normalized = value.replace(/\r\n/g, '\n');
  const escaped = normalized
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t');
  if (normalized.includes('\n') || normalized.includes('\t')) {
    const dq = normalized
      .replace(/\\/g, '\\\\')
      .replace(/"/g, '\\"')
      .replace(/\$/g, '\\$')
      .replace(/\n/g, '\\n')
      .replace(/\t/g, '\\t');
    return `"${dq}"`;
  }
  return `'${escaped}'`;
}

function formatNum(n: number): string {
  return (Math.round(n * 100) / 100).toString();
}

function buildFontStyleStr(style: TextStyle): string {
  let s = '';
  if (style.bold) s += 'B';
  if (style.italic) s += 'I';
  if (style.underline) s += 'U';
  return s;
}

function emitTextElement(el: TextElement, applyShiftVar: boolean): string[] {
  const lines: string[] = [];
  const yExpr = applyShiftVar
    ? `(${formatNum(el.yMm)} + $desplazamientoY)`
    : formatNum(el.yMm);

  lines.push(`    // Elemento de texto: ${el.name.replace(/\n/g, ' ')}`);

  const hasFill = Boolean(el.appearance.fillColor);
  const hasBorder = el.appearance.borderWidthMm > 0;

  if (hasFill || hasBorder) {
    if (hasFill && el.appearance.fillColor) {
      const [fr, fg, fb] = hexToRgbTuple(el.appearance.fillColor);
      lines.push(`    $pdf->SetFillColor(${fr}, ${fg}, ${fb});`);
    }
    if (hasBorder) {
      const [br, bg, bb] = hexToRgbTuple(el.appearance.borderColor);
      lines.push(`    $pdf->SetDrawColor(${br}, ${bg}, ${bb});`);
      lines.push(`    $pdf->SetLineWidth(${formatNum(el.appearance.borderWidthMm)});`);
    }
    const rectStyle = hasFill && hasBorder ? 'DF' : hasFill ? 'F' : 'D';
    lines.push(
      `    $pdf->Rect(${formatNum(el.xMm)}, ${yExpr}, ${formatNum(el.widthMm)}, ${formatNum(el.heightMm)}, '${rectStyle}');`
    );
  }

  const [tr, tg, tb] = hexToRgbTuple(el.textStyle.color);
  const fpdfStyle = buildFontStyleStr(el.textStyle);
  lines.push(
    `    $pdf->SetFont('${el.textStyle.fontFamily}', '${fpdfStyle}', ${formatNum(el.textStyle.fontSizePt)});`
  );
  lines.push(`    $pdf->SetTextColor(${tr}, ${tg}, ${tb});`);

  const pad = Math.max(0, el.appearance.paddingMm);
  const innerX = el.xMm + pad;
  const innerYExpr = applyShiftVar
    ? `(${formatNum(el.yMm + pad)} + $desplazamientoY)`
    : formatNum(el.yMm + pad);
  const innerW = Math.max(2, el.widthMm - pad * 2);

  lines.push(`    $pdf->SetXY(${formatNum(innerX)}, ${innerYExpr});`);
  lines.push(
    `    $pdf->MultiCell(${formatNum(innerW)}, ${formatNum(el.textStyle.lineHeightMm)}, $encode($interpolar(${phpString(el.content)})), 0, '${el.textStyle.align}', false);`
  );
  lines.push('');
  return lines;
}

function emitShapeElement(el: ShapeElement, applyShiftVar: boolean): string[] {
  const lines: string[] = [];
  const yExpr = applyShiftVar
    ? `(${formatNum(el.yMm)} + $desplazamientoY)`
    : formatNum(el.yMm);

  lines.push(`    // Forma: ${el.name.replace(/\n/g, ' ')}`);
  const [sr, sg, sb] = hexToRgbTuple(el.strokeColor);
  lines.push(`    $pdf->SetDrawColor(${sr}, ${sg}, ${sb});`);
  lines.push(`    $pdf->SetLineWidth(${formatNum(Math.max(0.1, el.strokeWidthMm))});`);

  if (el.type === 'line') {
    lines.push(
      `    $pdf->Line(${formatNum(el.xMm)}, ${yExpr}, ${formatNum(el.xMm + el.widthMm)}, ${yExpr});`
    );
  } else {
    const hasFill = Boolean(el.fillColor);
    if (hasFill && el.fillColor) {
      const [fr, fg, fb] = hexToRgbTuple(el.fillColor);
      lines.push(`    $pdf->SetFillColor(${fr}, ${fg}, ${fb});`);
    }
    const mode = hasFill && el.strokeWidthMm > 0 ? 'DF' : hasFill ? 'F' : 'D';
    lines.push(
      `    $pdf->Rect(${formatNum(el.xMm)}, ${yExpr}, ${formatNum(el.widthMm)}, ${formatNum(el.heightMm)}, '${mode}');`
    );
  }
  lines.push('');
  return lines;
}

function emitImageElement(el: ImageElement, applyShiftVar: boolean): string[] {
  const lines: string[] = [];
  lines.push(`    // Imagen: ${el.name.replace(/\n/g, ' ')}`);

  const x = formatNum(el.xMm);
  const y = applyShiftVar
    ? `(${formatNum(el.yMm)} + $desplazamientoY)`
    : formatNum(el.yMm);
  const w = formatNum(el.widthMm);
  const h = formatNum(el.preserveAspectRatio ? 0 : el.heightMm);
  const explicitFormat = el.imageFormat === 'AUTO' ? '' : el.imageFormat;

  if (el.phpPathOverride.trim() !== '') {
    lines.push(`    $rutaImg = $interpolar(${phpString(el.phpPathOverride.trim())});`);
    lines.push(`    if ($rutaImg !== '' && file_exists($rutaImg)) {`);
    lines.push(
      `        $pdf->Image($rutaImg, ${x}, ${y}, ${w}, ${h}${explicitFormat ? `, '${explicitFormat}'` : ''});`
    );
    if (el.src.startsWith('data:image/')) {
      lines.push(`    } else {`);
      lines.push(`        $renderBase64Img(${phpString(el.src)}, ${x}, ${y}, ${w}, ${h});`);
      lines.push(`    }`);
    } else {
      lines.push(`    }`);
    }
  } else if (el.src.startsWith('data:image/')) {
    lines.push(`    $renderBase64Img(${phpString(el.src)}, ${x}, ${y}, ${w}, ${h});`);
  } else if (el.src.trim() !== '') {
    lines.push(`    $rutaImg = ${phpString(el.src.trim())};`);
    lines.push(`    if (file_exists($rutaImg)) {`);
    lines.push(
      `        $pdf->Image($rutaImg, ${x}, ${y}, ${w}, ${h}${explicitFormat ? `, '${explicitFormat}'` : ''});`
    );
    lines.push(`    }`);
  }

  if (el.borderWidthMm > 0) {
    const [br, bg, bb] = hexToRgbTuple(el.borderColor);
    lines.push(`    $pdf->SetDrawColor(${br}, ${bg}, ${bb});`);
    lines.push(`    $pdf->SetLineWidth(${formatNum(el.borderWidthMm)});`);
    lines.push(`    $pdf->Rect(${x}, ${y}, ${w}, ${formatNum(el.heightMm)}, 'D');`);
  }

  lines.push('');
  return lines;
}

function emitTableCell(
  cell: TableCell,
  cx: number,
  cyExpr: string,
  cw: number,
  chExpr: string,
  pad: number,
  borderWidth: number,
  borderColor: string,
  contentExpr?: string
): string[] {
  const lines: string[] = [];
  const hasFill = Boolean(cell.fillColor);
  const hasBorder = borderWidth > 0;

  if (hasFill && cell.fillColor) {
    const [fr, fg, fb] = hexToRgbTuple(cell.fillColor);
    lines.push(`    $pdf->SetFillColor(${fr}, ${fg}, ${fb});`);
  }
  if (hasBorder) {
    const [br, bg, bb] = hexToRgbTuple(borderColor);
    lines.push(`    $pdf->SetDrawColor(${br}, ${bg}, ${bb});`);
    lines.push(`    $pdf->SetLineWidth(${formatNum(borderWidth)});`);
  }
  if (hasFill || hasBorder) {
    const mode = hasFill && hasBorder ? 'DF' : hasFill ? 'F' : 'D';
    lines.push(`    $pdf->Rect(${formatNum(cx)}, ${cyExpr}, ${formatNum(cw)}, ${chExpr}, '${mode}');`);
  }

  const [tr, tg, tb] = hexToRgbTuple(cell.textStyle.color);
  const fpdfStyle = buildFontStyleStr(cell.textStyle);
  lines.push(
    `    $pdf->SetFont('${cell.textStyle.fontFamily}', '${fpdfStyle}', ${formatNum(cell.textStyle.fontSizePt)});`
  );
  lines.push(`    $pdf->SetTextColor(${tr}, ${tg}, ${tb});`);

  const innerW = Math.max(1.5, cw - pad * 2);
  const valPhp = contentExpr ?? `$interpolar(${phpString(cell.content)})`;
  if (!contentExpr && cell.content.trim() === '✓') {
    lines.push(
      `    $dibujarMarca(${formatNum(cx)}, ${cyExpr}, ${formatNum(cw)}, ${chExpr}, ${tr}, ${tg}, ${tb}, ${formatNum(cell.textStyle.fontSizePt)}, 'check');`
    );
  } else if (contentExpr) {
    lines.push(`    $valorCelda = ${valPhp};`);
    lines.push(`    $valorTrim = trim($valorCelda);`);
    lines.push(`    if ($valorTrim === '✓') {`);
    lines.push(
      `        $dibujarMarca(${formatNum(cx)}, ${cyExpr}, ${formatNum(cw)}, ${chExpr}, ${tr}, ${tg}, ${tb}, ${formatNum(cell.textStyle.fontSizePt)}, 'check');`
    );
    lines.push(`    } elseif (strpos($valorTrim, '__MARK:') === 0 && substr($valorTrim, -2) === '__') {`);
    lines.push(`        $tipoMarca = substr($valorTrim, 7, -2);`);
    lines.push(
      `        $dibujarMarca(${formatNum(cx)}, ${cyExpr}, ${formatNum(cw)}, ${chExpr}, ${tr}, ${tg}, ${tb}, ${formatNum(cell.textStyle.fontSizePt)}, $tipoMarca);`
    );
    lines.push(`    } else {`);
    lines.push(`        $pdf->SetXY(${formatNum(cx + pad)}, (${cyExpr}) + ${formatNum(pad)});`);
    lines.push(
      `        $pdf->MultiCell(${formatNum(innerW)}, ${formatNum(cell.textStyle.lineHeightMm)}, $encode($valorCelda), 0, '${cell.textStyle.align}', false);`
    );
    lines.push(`    }`);
  } else {
    lines.push(`    $pdf->SetXY(${formatNum(cx + pad)}, (${cyExpr}) + ${formatNum(pad)});`);
    lines.push(
      `    $pdf->MultiCell(${formatNum(innerW)}, ${formatNum(cell.textStyle.lineHeightMm)}, $encode(${valPhp}), 0, '${cell.textStyle.align}', false);`
    );
  }

  return lines;
}

function emitTableElement(
  el: TableElement,
  pageWidthMm: number,
  pageBottomLimit: number,
  margins: { top: number; right: number; left: number },
  minBelowYMm: number,
  designGapMm: number,
  belowBlockHeightMm: number
): string[] {
  const lines: string[] = [];
  lines.push(`    // Tabla: ${el.name.replace(/\n/g, ' ')}`);
  const isDynamic = Boolean(el.dynamicRowsKey) && el.cells.length >= 2;
  const isLiteralMatrix = el.dynamicMode === 'literal_matrix';

  if (isDynamic && el.dynamicRowsKey) {
    const key = el.dynamicRowsKey.trim();
    const headerRow = el.cells[0];
    const headerH = el.rowHeightsMm[0] ?? 8.5;
    const templateRow = el.cells[1];
    const baseRowH = el.rowHeightsMm[1] ?? 9;

    lines.push(`    $yTabla = ${formatNum(el.yMm)};`);
    lines.push(`    $dibujarCabeceraTabla = static function (float $yPos) use ($pdf, $encode, $interpolar, $dibujarMarca): void {`);
    let hx = el.xMm;
    for (let c = 0; c < headerRow.length; c++) {
      const hCell = headerRow[c];
      const colW = el.columnWidthsMm[c] ?? getTableCellWidthMm(el, 0, c);
      const cellLines = emitTableCell(
        hCell,
        hx,
        '$yPos',
        colW,
        formatNum(headerH),
        el.cellPaddingMm,
        el.borderWidthMm,
        el.borderColor
      ).map((l) => '    ' + l);
      lines.push(...cellLines);
      hx += colW;
    }
    lines.push(`    };`);
    lines.push(`    $dibujarCabeceraTabla($yTabla);`);
    lines.push(`    $yTabla += ${formatNum(headerH)};`);
    lines.push('');

    lines.push(`    if (!empty($datos['${key}']) && is_array($datos['${key}'])) {`);
    lines.push(`        foreach ($datos['${key}'] as $fila) {`);
    if (isLiteralMatrix) {
      lines.push(`            $descInd = '';`);
      lines.push(`            $nivelInd = '';`);
      lines.push(`            $vinetaInd = 'check';`);
      lines.push(`            if (is_array($fila)) {`);
      lines.push(`                if (isset($fila['descripcion'])) { $descInd = (string)$fila['descripcion']; }`);
      lines.push(`                elseif (isset($fila[0])) { $descInd = (string)$fila[0]; }`);
      lines.push(`                if (isset($fila['nivel'])) { $nivelInd = strtolower(trim((string)$fila['nivel'])); }`);
      lines.push(`                if (isset($fila['vineta'])) {`);
      lines.push(`                    $vRaw = strtolower(trim((string)$fila['vineta']));`);
      lines.push(`                    if (in_array($vRaw, ['square', 'check', 'point', 'rombo'], true)) {`);
      lines.push(`                        $vinetaInd = $vRaw;`);
      lines.push(`                    }`);
      lines.push(`                }`);
      lines.push(`                $marcaToken = '__MARK:' . $vinetaInd . '__';`);
      lines.push(`                $celdasValores = [`);
      lines.push(`                    $descInd,`);
      lines.push(`                    isset($fila[1]) ? (trim((string)$fila[1]) === '✓' ? $marcaToken : (string)$fila[1]) : ($nivelInd === 'iniciado' ? $marcaToken : ''),`);
      lines.push(`                    isset($fila[2]) ? (trim((string)$fila[2]) === '✓' ? $marcaToken : (string)$fila[2]) : ($nivelInd === 'en proceso' ? $marcaToken : ''),`);
      lines.push(`                    isset($fila[3]) ? (trim((string)$fila[3]) === '✓' ? $marcaToken : (string)$fila[3]) : ($nivelInd === 'alcanzado' ? $marcaToken : ''),`);
      lines.push(`                    isset($fila[4]) ? (trim((string)$fila[4]) === '✓' ? $marcaToken : (string)$fila[4]) : ($nivelInd === 'destacado' ? $marcaToken : ''),`);
      lines.push(`                ];`);
      lines.push(`            } else {`);
      lines.push(`                $celdasValores = [(string)$fila, '', '', '', ''];`);
      lines.push(`            }`);
    } else {
      lines.push(`            $celdasValores = [];`);
      for (let c = 0; c < templateRow.length; c++) {
        lines.push(
          `            $celdasValores[] = is_array($fila) ? (isset($fila[${c}]) ? (string)$fila[${c}] : $interpolar(${phpString(templateRow[c].content)}, $fila)) : '';`
        );
      }
    }

    // Calculate dynamic row height
    const col0Style = templateRow[0]?.textStyle ?? {
      fontFamily: 'Arial',
      fontSizePt: 8.5,
      bold: false,
      italic: false,
      underline: false,
      color: '#0F172A',
      align: 'L',
      lineHeightMm: 3.7,
    };
    lines.push(
      `            $pdf->SetFont('${col0Style.fontFamily}', '${buildFontStyleStr(col0Style)}', ${formatNum(col0Style.fontSizePt)});`
    );
    lines.push(
      `            $lineasCol0 = $contarLineas($pdf, $encode((string)($celdasValores[0] ?? '')), ${formatNum(Math.max(2, (el.columnWidthsMm[0] ?? getTableCellWidthMm(el, 1, 0)) - el.cellPaddingMm * 2))});`
    );
    lines.push(
      `            $altoFila = max(${formatNum(baseRowH)}, $lineasCol0 * ${formatNum(col0Style.lineHeightMm)} + ${formatNum(el.cellPaddingMm * 2)});`
    );
    lines.push(`            if ($yTabla + $altoFila > ${formatNum(pageBottomLimit)}) {`);
    lines.push(`                $pdf->AddPage();`);
    lines.push(`                $yTabla = ${formatNum(Math.max(12, margins.top))};`);
    lines.push(`                $dibujarCabeceraTabla($yTabla);`);
    lines.push(`                $yTabla += ${formatNum(headerH)};`);
    lines.push(`            }`);

    let loopX = el.xMm;
    for (let c = 0; c < templateRow.length; c++) {
      const cell = templateRow[c];
      const colW = el.columnWidthsMm[c] ?? getTableCellWidthMm(el, 1, c);
      const cellLines = emitTableCell(
        cell,
        loopX,
        '$yTabla',
        colW,
        '$altoFila',
        el.cellPaddingMm,
        el.borderWidthMm,
        el.borderColor,
        `(string)($celdasValores[${c}] ?? '')`
      ).map((l) => '        ' + l);
      lines.push(...cellLines);
      loopX += colW;
    }
    lines.push(`            $yTabla += $altoFila;`);
    lines.push(`        }`);
    lines.push(`    } else {`);
    for (let rr = 1; rr < el.cells.length; rr++) {
      const fRow = el.cells[rr];
      const fRowH = el.rowHeightsMm[rr] ?? baseRowH;
      let fx = el.xMm;
      for (let cc = 0; cc < fRow.length; cc++) {
        const fCell = fRow[cc];
        const fColW = getTableCellWidthMm(el, rr, cc);
        const emitted = emitTableCell(
          fCell,
          fx,
          '$yTabla',
          fColW,
          formatNum(fRowH),
          el.cellPaddingMm,
          el.borderWidthMm,
          el.borderColor
        ).map((l) => '    ' + l);
        lines.push(...emitted);
        fx += fColW;
      }
      lines.push(`        $yTabla += ${formatNum(fRowH)};`);
    }
    lines.push(`    }`);

    if (el.footerRowLabel) {
      const totalW = el.columnWidthsMm.reduce((acc, w) => acc + w, 0);
      const valKey = el.footerRowValueKey ?? 'recomendaciones';
      const footerHBase = el.footerRowHeightMm ?? 14;
      const footerFontFamily = el.cells[1]?.[0]?.textStyle.fontFamily ?? 'Arial';
      const footerFontPt =
        el.footerRowFontSizePt ?? el.cells[1]?.[0]?.textStyle.fontSizePt ?? 8.5;
      const footerLineH = el.footerRowLineHeightMm ?? 4.0;
      lines.push('');
      lines.push(`    // Fila final de ${el.footerRowLabel}`);
      lines.push(`    $textoFooter = trim((string)($contexto[${phpString(valKey)}] ?? ''));`);
      lines.push(`    $textoCompletoFooter = $textoFooter !== '' ? ${phpString(el.footerRowLabel + ' ')} . $textoFooter : ${phpString(el.footerRowLabel)};`);
      lines.push(`    $pdf->SetFont('${footerFontFamily}', '', ${formatNum(footerFontPt)});`);
      lines.push(`    $lineasFooter = $contarLineas($pdf, $encode($textoCompletoFooter), ${formatNum(Math.max(4, totalW - el.cellPaddingMm * 2))});`);
      lines.push(`    $altoFooter = max(${formatNum(footerHBase)}, $lineasFooter * ${formatNum(footerLineH)} + ${formatNum(el.cellPaddingMm * 2 + 2)});`);
      lines.push(`    if ($yTabla + $altoFooter > ${formatNum(pageBottomLimit)}) {`);
      lines.push(`        $pdf->AddPage();`);
      lines.push(`        $yTabla = ${formatNum(Math.max(12, margins.top))};`);
      lines.push(`    }`);
      if (el.borderWidthMm > 0) {
        const [br, bg, bb] = hexToRgbTuple(el.borderColor);
        lines.push(`    $pdf->SetFillColor(255, 255, 255);`);
        lines.push(`    $pdf->SetDrawColor(${br}, ${bg}, ${bb});`);
        lines.push(`    $pdf->SetLineWidth(${formatNum(el.borderWidthMm)});`);
        lines.push(`    $pdf->Rect(${formatNum(el.xMm)}, $yTabla, ${formatNum(totalW)}, $altoFooter, 'DF');`);
      }
      lines.push(`    $pdf->SetTextColor(15, 23, 42);`);
      lines.push(`    $pdf->SetFont('${footerFontFamily}', 'B', ${formatNum(footerFontPt)});`);
      lines.push(`    $pdf->SetXY(${formatNum(el.xMm + el.cellPaddingMm)}, $yTabla + ${formatNum(el.cellPaddingMm)});`);
      lines.push(`    $pdf->Write(${formatNum(footerLineH)}, $encode(${phpString(el.footerRowLabel + ' ')}));`);
      lines.push(`    if ($textoFooter !== '') {`);
      lines.push(`        $pdf->SetFont('${footerFontFamily}', '', ${formatNum(footerFontPt)});`);
      lines.push(`        $pdf->SetLeftMargin(${formatNum(el.xMm + el.cellPaddingMm)});`);
      lines.push(`        $pdf->SetRightMargin(${formatNum(Math.max(2, pageWidthMm - (el.xMm + totalW - el.cellPaddingMm)))});`);
      lines.push(`        $pdf->Write(${formatNum(footerLineH)}, $encode($textoFooter));`);
      lines.push(`        $pdf->SetMargins(${formatNum(margins.left)}, ${formatNum(margins.top)}, ${formatNum(margins.right)});`);
      lines.push(`    }`);
      lines.push(`    $yTabla += $altoFooter;`);
    }

    if (Number.isFinite(minBelowYMm)) {
      lines.push('');
      lines.push(`    // Ajustar desplazamiento vertical para elementos ubicados debajo de la tabla`);
      lines.push(`    $yFirmasDeseado = $yTabla + ${formatNum(designGapMm)};`);
      lines.push(`    if ($yFirmasDeseado + ${formatNum(belowBlockHeightMm)} > ${formatNum(pageBottomLimit)}) {`);
      lines.push(`        $pdf->AddPage();`);
      lines.push(`        $desplazamientoY = ${formatNum(Math.max(12, margins.top) - minBelowYMm)};`);
      lines.push(`    } else {`);
      lines.push(`        $desplazamientoY = $yFirmasDeseado - ${formatNum(minBelowYMm)};`);
      lines.push(`    }`);
    }

    lines.push('');
    return lines;
  }

  let currentY = el.yMm;
  for (let r = 0; r < el.cells.length; r++) {
    const row = el.cells[r];
    const rowH = el.rowHeightsMm[r] ?? 8;
    let currentX = el.xMm;

    for (let c = 0; c < row.length; c++) {
      const cell = row[c];
      const colW = getTableCellWidthMm(el, r, c);
      lines.push(
        ...emitTableCell(
          cell,
          currentX,
          formatNum(currentY),
          colW,
          formatNum(rowH),
          el.cellPaddingMm,
          el.borderWidthMm,
          el.borderColor
        )
      );
      currentX += colW;
    }
    currentY += rowH;
  }

  lines.push('');
  return lines;
}

export function generateSingleFileFpdfPhp(doc: TemplateDocument): string {
  const { widthMm, heightMm } = getPageDimensionsMm(doc.page);
  const fpdfOrientation = doc.page.orientation === 'landscape' ? 'L' : 'P';
  const baseShort = Math.min(widthMm, heightMm);
  const baseLong = Math.max(widthMm, heightMm);
  const pageBottomLimit = heightMm - Math.max(10, doc.page.margins.bottom);

  const dynTable = doc.elements.find(
    (e) => e.type === 'table' && e.dynamicRowsKey === 'indicadores'
  ) as TableElement | undefined;
  const dynTableBodyBottomMm = dynTable
    ? dynTable.yMm + Math.max(dynTable.heightMm, getTableBodyHeightMm(dynTable))
    : Infinity;
  const dynTableThresholdMm = dynTable ? dynTableBodyBottomMm - 2 : Infinity;
  const isBelowElement = (el: CanvasElement) =>
    Boolean(dynTable) && el.id !== dynTable?.id && el.yMm >= dynTableThresholdMm;
  const belowEls = doc.elements.filter(isBelowElement);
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

  const detectedFields = extractDynamicFieldsFromElements(doc.elements);
  const presetInfo = PAPER_PRESETS[doc.page.preset] ?? PAPER_PRESETS.a4;

  const defaultMapEntries = detectedFields.map((field) => {
    const sampleVal = doc.sampleData[field] ?? `[${field}]`;
    return `        ${phpString(field)} => ${phpString(sampleVal)},`;
  });

  const orderedElements = dynTable
    ? [
        ...doc.elements.filter((el) => !isBelowElement(el)),
        ...doc.elements.filter((el) => isBelowElement(el)),
      ]
    : doc.elements;

  const bodyLines: string[] = [];
  for (const el of orderedElements) {
    const isBelowDynTable = isBelowElement(el);
    if (el.type === 'text') {
      bodyLines.push(...emitTextElement(el, isBelowDynTable));
    } else if (el.type === 'line' || el.type === 'rect') {
      bodyLines.push(...emitShapeElement(el, isBelowDynTable));
    } else if (el.type === 'image') {
      bodyLines.push(...emitImageElement(el, isBelowDynTable));
    } else if (el.type === 'table') {
      bodyLines.push(
        ...emitTableElement(
          el,
          widthMm,
          pageBottomLimit,
          doc.page.margins,
          minBelowYMm,
          designGapMm,
          belowBlockHeightMm
        )
      );
    }
  }

  const hasEmbeddedImages = doc.elements.some(
    (el) => el.type === 'image' && el.src.startsWith('data:image/')
  );

  const base64HelperCode = hasEmbeddedImages
    ? `
    $renderBase64ImgRaw = static function (FPDF $pdf, string $dataUri, float $x, float $y, float $w, float $h): void {
        if (!preg_match('/^data:image\\/(png|jpe?g);base64,(.+)$/i', $dataUri, $m)) {
            return;
        }
        $ext = strtolower($m[1]) === 'jpeg' ? 'jpg' : strtolower($m[1]);
        $bin = base64_decode($m[2], true);
        if ($bin === false) {
            return;
        }
        $tmp = tempnam(sys_get_temp_dir(), 'pliego_img_') . '.' . $ext;
        if (@file_put_contents($tmp, $bin) !== false) {
            try {
                $pdf->Image($tmp, $x, $y, $w, $h, strtoupper($ext));
            } finally {
                @unlink($tmp);
            }
        }
    };`
    : '';

  const base64WrapperCall = hasEmbeddedImages
    ? `
    $renderBase64Img = static function (string $dataUri, float $x, float $y, float $w, float $h) use ($pdf, $renderBase64ImgRaw): void {
        $renderBase64ImgRaw($pdf, $dataUri, $x, $y, $w, $h);
    };`
    : '';

  const fnName = 'generarPlantillaPDF';

  return `<?php
/**
 * Plantilla generada con Boletazo
 * Nombre: ${doc.name.replace(/\*\//g, '')}
 * Hoja: ${presetInfo.label} (${formatNum(widthMm)} x ${formatNum(heightMm)} mm) - ${fpdfOrientation === 'P' ? 'Vertical' : 'Horizontal'}
 *
 * REQUISITO: Tener disponible fpdf.php (http://www.fpdf.org/)
 *
 * USO DESDE OTRO ARCHIVO PHP:
 *   require_once __DIR__ . '/plantilla.php';
 *   ${fnName}([
${detectedFields.slice(0, 4).map((f) => ` *       '${f}' => 'Valor real',`).join('\n') || " *       // 'campo' => 'Valor real',"}
 *       // 'indicadores' => [
 *       //     ['descripcion' => 'Domina las normas...', 'nivel' => 'Alcanzado', 'vineta' => 'check'], // square | check | point | rombo
 *       // ],
 *   ], 'I', 'documento.pdf');
 *
 * PARÁMETRO $destino:
 *   'I' = Mostrar en navegador | 'D' = Descargar | 'S' = Devolver bytes | 'F' = Guardar en disco
 */

declare(strict_types=1);

if (!function_exists('${fnName}')) {
    /**
     * Genera el documento PDF a partir de los datos proporcionados.
     *
     * @param array<string, mixed> $datos Valores para los marcadores {{campo}}
     * @param string $destino 'I' (navegador), 'D' (descarga), 'F' (archivo), 'S' (string), 'RAW' (retorna objeto FPDF)
     * @param string $nombreArchivo Nombre del archivo de salida
     * @param string|null $rutaFpdf Ruta opcional hacia fpdf.php
     * @return mixed Bytes PDF (si $destino === 'S'), objeto FPDF (si $destino === 'RAW') o void/string
     */
    function ${fnName}(
        array $datos = [],
        string $destino = 'I',
        string $nombreArchivo = 'documento.pdf',
        ?string $rutaFpdf = null
    ) {
        if (!class_exists('FPDF')) {
            $candidatos = array_filter([
                $rutaFpdf,
                __DIR__ . '/fpdf.php',
                __DIR__ . '/fpdf/fpdf.php',
                __DIR__ . '/vendor/setasign/fpdf/fpdf.php',
                __DIR__ . '/vendor/fpdf/fpdf/src/Fpdf/Fpdf.php',
            ]);
            foreach ($candidatos as $ruta) {
                if (is_string($ruta) && file_exists($ruta)) {
                    require_once $ruta;
                    break;
                }
            }
        }

        if (!class_exists('FPDF')) {
            throw new RuntimeException('No se encontró la librería FPDF (fpdf.php). Indique la ruta en el 4to parámetro.');
        }

        // Valores predeterminados detectados en la plantilla
        $valoresPorDefecto = [
${defaultMapEntries.length > 0 ? defaultMapEntries.join('\n') : '        // Sin marcadores dinámicos declarados'}
        ];

        $contexto = array_merge($valoresPorDefecto, $datos);

        // Conversión UTF-8 a Windows-1252 / ISO-8859-1 compatible con fuentes estándar de FPDF
        $encode = static function (string $texto): string {
            if ($texto === '') {
                return '';
            }
            if (function_exists('iconv')) {
                $conv = @iconv('UTF-8', 'windows-1252//TRANSLIT//IGNORE', $texto);
                if ($conv !== false) {
                    return $conv;
                }
            }
            if (function_exists('mb_convert_encoding')) {
                return mb_convert_encoding($texto, 'ISO-8859-1', 'UTF-8');
            }
            return $texto;
        };

        // Estima cuántas líneas ocupará un texto en MultiCell según el ancho disponible
        $contarLineas = static function (FPDF $pdf, string $texto, float $ancho): int {
            if ($texto === '') {
                return 1;
            }
            $parrafos = explode("\\n", str_replace("\\r\\n", "\\n", $texto));
            $total = 0;
            $wMax = max(1.0, $ancho - 0.5);
            foreach ($parrafos as $p) {
                if (trim($p) === '') {
                    $total++;
                    continue;
                }
                $palabras = preg_split('/\\s+/', trim($p)) ?: [];
                $lineaActual = '';
                $lineasP = 1;
                foreach ($palabras as $pal) {
                    $prueba = $lineaActual === '' ? $pal : ($lineaActual . ' ' . $pal);
                    if ($pdf->GetStringWidth($prueba) <= $wMax) {
                        $lineaActual = $prueba;
                    } else {
                        $lineasP++;
                        $lineaActual = $pal;
                    }
                }
                $total += $lineasP;
            }
            return max(1, $total);
        };

        // Interpola marcadores {{campo}} dentro de cualquier cadena
        $interpolar = static function (string $plantilla, ?array $extra = null) use ($contexto): string {
            $fuente = $extra !== null ? array_merge($contexto, $extra) : $contexto;
            return (string)preg_replace_callback(
                '/\\{\\{\\s*([a-zA-Z0-9_.-]+)\\s*\\}\\}/',
                static function (array $m) use ($fuente): string {
                    $clave = $m[1];
                    if (array_key_exists($clave, $fuente) && !is_array($fuente[$clave])) {
                        return (string)$fuente[$clave];
                    }
                    return $m[0];
                },
                $plantilla
            );
        };
        // Dibuja una viñeta vectorial centrada dentro de una celda (square, check, point o rombo)
        $dibujarMarca = static function (
            float $cx,
            float $cy,
            float $cw,
            float $ch,
            int $r,
            int $g,
            int $b,
            float $pt = 9.0,
            string $tipo = 'check'
        ) use ($pdf): void {
            $s = max(1.8, $pt * 0.28);
            $mx = $cx + $cw / 2.0;
            $my = $cy + $ch / 2.0;
            $tipoNorm = strtolower(trim($tipo));

            if ($tipoNorm === 'square') {
                $sq = $s * 0.96;
                $pdf->SetFillColor($r, $g, $b);
                $pdf->Rect($mx - $sq / 2.0, $my - $sq / 2.0, $sq, $sq, 'F');
                return;
            }

            if ($tipoNorm === 'point') {
                $rad = $s * 0.44;
                $pdf->SetFillColor($r, $g, $b);
                $step = 0.06;
                for ($dy = -$rad; $dy <= $rad; $dy += $step) {
                    $halfChord = sqrt(max(0.0, ($rad * $rad) - ($dy * $dy)));
                    if ($halfChord > 0.01) {
                        $pdf->Rect($mx - $halfChord, $my + $dy - 0.04, $halfChord * 2.0, 0.09, 'F');
                    }
                }
                return;
            }

            if ($tipoNorm === 'rombo') {
                $d = $s * 0.62;
                $pdf->SetFillColor($r, $g, $b);
                $step = 0.06;
                for ($dy = -$d; $dy <= $d; $dy += $step) {
                    $halfW = max(0.0, $d - abs($dy));
                    if ($halfW > 0.01) {
                        $pdf->Rect($mx - $halfW, $my + $dy - 0.04, $halfW * 2.0, 0.09, 'F');
                    }
                }
                return;
            }

            $pdf->SetDrawColor($r, $g, $b);
            $pdf->SetLineWidth(max(0.35, $s * 0.18));
            $pdf->Line($mx - $s * 0.55, $my + $s * 0.05, $mx - $s * 0.12, $my + $s * 0.48);
            $pdf->Line($mx - $s * 0.12, $my + $s * 0.48, $mx + $s * 0.62, $my - $s * 0.42);
        };
${base64HelperCode}
        // Inicializar documento FPDF (${presetInfo.label}, orientación ${fpdfOrientation})
        $pdf = new FPDF('${fpdfOrientation}', 'mm', [${formatNum(baseShort)}, ${formatNum(baseLong)}]);
        $pdf->SetMargins(${formatNum(doc.page.margins.left)}, ${formatNum(doc.page.margins.top)}, ${formatNum(doc.page.margins.right)});
        $pdf->SetAutoPageBreak(false);
        $pdf->SetTitle($encode(${phpString(doc.name)}));
        $pdf->AddPage('${fpdfOrientation}');
        $desplazamientoY = 0.0;
${base64WrapperCall}
${bodyLines.map((line) => (line ? '    ' + line : '')).join('\n')}
        if (strtoupper($destino) === 'RAW') {
            return $pdf;
        }

        return $pdf->Output($destino, $nombreArchivo);
    }
}

// Ejecución directa si este archivo es invocado por URL o CLI
if (
    PHP_SAPI !== 'cli'
    && isset($_SERVER['SCRIPT_FILENAME'])
    && realpath(__FILE__) === realpath((string)$_SERVER['SCRIPT_FILENAME'])
) {
    $entrada = $_GET;
    $jsonBody = file_get_contents('php://input');
    if (is_string($jsonBody) && $jsonBody !== '') {
        $decodificado = json_decode($jsonBody, true);
        if (is_array($decodificado)) {
            $entrada = array_merge($entrada, $decodificado);
        }
    }
    ${fnName}($entrada, 'I', 'documento.pdf');
}
`;
}
