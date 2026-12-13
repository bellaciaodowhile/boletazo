import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  BoletaInforme,
  ConfiguracionPlantel,
  Estudiante,
  IndicadorVineta,
  normalizeIndicadorVineta,
} from '../types/school';
import {
  TableElement,
  TemplateDocument,
  TextElement,
} from '../types/template';
import { buildBoletaSampleMap } from '../utils/boletaMapper';
import { IndicadorVinetaIcon } from './IndicadorVinetaIcon';
import {
  getElementVisualHeightMm,
  getPageDimensionsMm,
  getTableBodyHeightMm,
  getTableCellWidthMm,
  getTableTotalWidthMm,
  interpolateSampleText,
  mapFpdfFontToCss,
  mmToPx,
  ptToPx,
  pxToMm,
  roundMm,
} from '../utils/paperSizes';

export interface BoletaOverflowInfo {
  isOverflowing: boolean;
  excessMm: number;
  contentBottomMm: number;
  pageLimitMm: number;
}

interface BoletaPreviewSheetProps {
  template: TemplateDocument;
  plantel: ConfiguracionPlantel;
  estudiante: Estudiante;
  boleta: BoletaInforme;
  zoom?: number;
  onOverflowChange?: (info: BoletaOverflowInfo) => void;
}

export const BoletaPreviewSheet: React.FC<BoletaPreviewSheetProps> = ({
  template,
  plantel,
  estudiante,
  boleta,
  zoom = 0.72,
  onOverflowChange,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const dynamicTableRef = useRef<HTMLDivElement | null>(null);
  const onOverflowChangeRef = useRef(onOverflowChange);
  onOverflowChangeRef.current = onOverflowChange;
  const [containerWidth, setContainerWidth] = useState<number>(0);
  const [dynamicTableHeightPx, setDynamicTableHeightPx] = useState<number>(0);
  const [measuredBottomPx, setMeasuredBottomPx] = useState<number>(0);

  const safeElements = Array.isArray(template?.elements) ? template.elements : [];
  const safeIndicadores = Array.isArray(boleta?.indicadores) ? boleta.indicadores : [];

  useEffect(() => {
    const node = wrapperRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    const update = () => setContainerWidth(node.clientWidth);
    update();
    const obs = new ResizeObserver(update);
    obs.observe(node);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const tableNode = dynamicTableRef.current;
    if (!tableNode || typeof ResizeObserver === 'undefined') {
      setDynamicTableHeightPx(0);
      return;
    }
    const updateHeight = () => setDynamicTableHeightPx(tableNode.offsetHeight);
    updateHeight();
    const obs = new ResizeObserver(updateHeight);
    obs.observe(tableNode);
    return () => obs.disconnect();
  }, [safeIndicadores, boleta?.recomendaciones, template, zoom, containerWidth]);

  const { widthMm, heightMm } = getPageDimensionsMm(template.page);
  const baseWidthPx = mmToPx(widthMm, 1);
  const effectiveZoom =
    containerWidth > 40 ? Math.min(zoom, (containerWidth - 4) / baseWidthPx) : zoom;
  const paperWidthPx = mmToPx(widthMm, effectiveZoom);
  const paperHeightPx = mmToPx(heightMm, effectiveZoom);
  const bottomMarginMm = Number.isFinite(template?.page?.margins?.bottom)
    ? template.page.margins.bottom
    : 12;
  const pageBottomLimitMm = heightMm - Math.max(10, bottomMarginMm);
  const pageBottomLimitPx = mmToPx(pageBottomLimitMm, effectiveZoom);
  const sampleMap = buildBoletaSampleMap(plantel, estudiante, {
    ...boleta,
    indicadores: safeIndicadores,
  });

  // Calculate dynamic Y shift for elements placed below an expanding dynamic table
  const dynTable = safeElements.find(
    (e) => e.type === 'table' && e.dynamicRowsKey === 'indicadores'
  ) as TableElement | undefined;
  const dynTableBodyBottomMm = dynTable
    ? dynTable.yMm + Math.max(dynTable.heightMm, getTableBodyHeightMm(dynTable))
    : Infinity;
  const dynTableThresholdMm = dynTable ? dynTableBodyBottomMm - 2 : Infinity;
  const belowTableElements = dynTable
    ? safeElements.filter(
        (e) => e.id !== dynTable.id && e.yMm >= dynTableThresholdMm
      )
    : [];
  const minBelowYMm =
    belowTableElements.length > 0
      ? Math.min(...belowTableElements.map((e) => e.yMm))
      : Infinity;

  const designTableVisualBottomMm = dynTable
    ? dynTable.yMm + getElementVisualHeightMm(dynTable)
    : Infinity;
  const designGapMm =
    dynTable && Number.isFinite(minBelowYMm)
      ? Math.max(0, minBelowYMm - designTableVisualBottomMm)
      : 0;

  let belowShiftPx = 0;
  if (dynTable && dynamicTableHeightPx > 0 && Number.isFinite(minBelowYMm)) {
    const dynTopPx = mmToPx(dynTable.yMm, effectiveZoom);
    const gapPx = mmToPx(designGapMm, effectiveZoom);
    const anchorBelowPx = mmToPx(minBelowYMm, effectiveZoom);
    belowShiftPx = dynTopPx + dynamicTableHeightPx + gapPx - anchorBelowPx;
  }

  let estimatedMaxBottomPx = 0;
  for (const el of safeElements) {
    const isDyn = Boolean(dynTable) && el.id === dynTable?.id;
    const isBelowDyn =
      Boolean(dynTable) && el.id !== dynTable?.id && el.yMm >= dynTableThresholdMm;
    const elTopPx = mmToPx(el.yMm, effectiveZoom) + (isBelowDyn ? belowShiftPx : 0);
    const elHeightPx =
      isDyn && dynamicTableHeightPx > 0
        ? dynamicTableHeightPx
        : mmToPx(getElementVisualHeightMm(el), effectiveZoom);
    const bottom = elTopPx + elHeightPx;
    if (bottom > estimatedMaxBottomPx) estimatedMaxBottomPx = bottom;
  }

  useLayoutEffect(() => {
    const sheetNode = sheetRef.current;
    if (!sheetNode) return;
    let maxBottom = 0;
    const children = sheetNode.querySelectorAll<HTMLElement>('[data-boleta-el="true"]');
    children.forEach((child) => {
      const bottom = child.offsetTop + child.offsetHeight;
      if (bottom > maxBottom) maxBottom = bottom;
    });
    setMeasuredBottomPx(maxBottom);
  }, [
    safeIndicadores,
    boleta?.recomendaciones,
    boleta?.proyectoAprendizaje,
    boleta?.docenteNombre,
    boleta?.fechaEntrega,
    estudiante?.nombres,
    estudiante?.apellidos,
    template,
    effectiveZoom,
    dynamicTableHeightPx,
    belowShiftPx,
  ]);

  const effectiveBottomPx = Math.max(estimatedMaxBottomPx, measuredBottomPx);
  const contentBottomMm = roundMm(pxToMm(effectiveBottomPx, effectiveZoom));
  const exceedsMarginLimit = effectiveBottomPx > pageBottomLimitPx + 1.5;
  const exceedsPaperBottom = effectiveBottomPx > paperHeightPx + 1.5;
  const isOverflowing = exceedsMarginLimit || exceedsPaperBottom;
  const excessMm = isOverflowing
    ? roundMm(Math.max(0.1, contentBottomMm - pageBottomLimitMm))
    : 0;

  useEffect(() => {
    onOverflowChangeRef.current?.({
      isOverflowing,
      excessMm,
      contentBottomMm,
      pageLimitMm: roundMm(pageBottomLimitMm),
    });
  }, [isOverflowing, excessMm, contentBottomMm, pageBottomLimitMm]);

  const requiredSheetHeightPx = isOverflowing
    ? Math.max(paperHeightPx, effectiveBottomPx + mmToPx(10, effectiveZoom))
    : paperHeightPx;

  const textAlignCss = (align: 'L' | 'C' | 'R' | 'J') => {
    switch (align) {
      case 'C':
        return 'center';
      case 'R':
        return 'right';
      case 'J':
        return 'justify';
      case 'L':
      default:
        return 'left';
    }
  };

  return (
    <div ref={wrapperRef} className="w-full flex flex-col items-center gap-2">
      {isOverflowing && (
        <div
          role="alert"
          className="w-full flex items-start gap-2.5 px-3 py-2 rounded-md border border-red-300 bg-red-50 text-red-900 text-xs"
          style={{ maxWidth: paperWidthPx }}
        >
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="font-semibold text-red-800">
              Sobrepasa 1 página (+{excessMm.toFixed(1)} mm sobre el límite de Página 1)
            </p>
            <p className="text-[11px] text-red-700 mt-0.5">
              La boleta siempre debe caber en 1 sola página. Reduce la cantidad o largo de los
              indicadores, recomendaciones o ajusta los espacios de la plantilla.
            </p>
          </div>
        </div>
      )}

      <div
        ref={sheetRef}
        className={`bg-white relative shadow-[0_6px_24px_rgba(15,23,42,0.12)] border shrink-0 overflow-hidden ${
          isOverflowing ? 'border-red-500 ring-1 ring-red-400' : 'border-slate-300'
        }`}
        style={{ width: paperWidthPx, height: requiredSheetHeightPx }}
      >
        {safeElements.map((el) => {
          const isBelowDynamicTable =
            Boolean(dynTable) && el.id !== dynTable?.id && el.yMm >= dynTableThresholdMm;
          const left = mmToPx(el.xMm, effectiveZoom);
          const top =
            mmToPx(el.yMm, effectiveZoom) + (isBelowDynamicTable ? belowShiftPx : 0);
          const width = mmToPx(el.widthMm, effectiveZoom);
          const height = mmToPx(el.heightMm, effectiveZoom);

          if (el.type === 'text') {
            const t = el as TextElement;
            const borderPx =
              t.appearance.borderWidthMm > 0
                ? Math.max(1, mmToPx(t.appearance.borderWidthMm, effectiveZoom))
                : 0;
            return (
              <div
                key={el.id}
                data-boleta-el="true"
                className="absolute overflow-hidden whitespace-pre-wrap break-words"
                style={{
                  left,
                  top,
                  width,
                  minHeight: height,
                  backgroundColor: t.appearance.fillColor ?? 'transparent',
                  border:
                    borderPx > 0
                      ? `${borderPx}px solid ${t.appearance.borderColor}`
                      : 'none',
                  padding: mmToPx(t.appearance.paddingMm, effectiveZoom),
                  fontFamily: mapFpdfFontToCss(t.textStyle.fontFamily),
                  fontSize: ptToPx(t.textStyle.fontSizePt, effectiveZoom),
                  fontWeight: t.textStyle.bold ? 700 : 400,
                  fontStyle: t.textStyle.italic ? 'italic' : 'normal',
                  textDecoration: t.textStyle.underline ? 'underline' : 'none',
                  color: t.textStyle.color,
                  textAlign: textAlignCss(t.textStyle.align),
                  lineHeight: `${mmToPx(t.textStyle.lineHeightMm, effectiveZoom)}px`,
                }}
              >
                {interpolateSampleText(t.content, sampleMap, true)}
              </div>
            );
          }

          if (el.type === 'image') {
            const borderPx =
              el.borderWidthMm > 0
                ? Math.max(1, mmToPx(el.borderWidthMm, effectiveZoom))
                : 0;
            return (
              <div
                key={el.id}
                data-boleta-el="true"
                className="absolute"
                style={{
                  left,
                  top,
                  width,
                  height,
                  border:
                    borderPx > 0 ? `${borderPx}px solid ${el.borderColor}` : 'none',
                }}
              >
                {el.src ? (
                  <img
                    src={el.src}
                    alt={el.name}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full ${
                      el.preserveAspectRatio ? 'object-contain' : 'object-fill'
                    }`}
                  />
                ) : null}
              </div>
            );
          }

          if (el.type === 'line') {
            return (
              <div
                key={el.id}
                data-boleta-el="true"
                className="absolute"
                style={{
                  left,
                  top,
                  width,
                  height: Math.max(1, mmToPx(el.strokeWidthMm, effectiveZoom)),
                  backgroundColor: el.strokeColor,
                }}
              />
            );
          }

          if (el.type === 'rect') {
            return (
              <div
                key={el.id}
                data-boleta-el="true"
                className="absolute"
                style={{
                  left,
                  top,
                  width,
                  height,
                  backgroundColor: el.fillColor ?? 'transparent',
                  border:
                    el.strokeWidthMm > 0
                      ? `${Math.max(1, mmToPx(el.strokeWidthMm, effectiveZoom))}px solid ${el.strokeColor}`
                      : 'none',
                }}
              />
            );
          }

          if (el.type === 'table') {
            const tbl = el as TableElement;
            const borderPx =
              tbl.borderWidthMm > 0
                ? Math.max(1, mmToPx(tbl.borderWidthMm, effectiveZoom))
                : 0;
            const padPx = mmToPx(tbl.cellPaddingMm, effectiveZoom);
            const totalW = getTableTotalWidthMm(tbl);
            const tblCells = Array.isArray(tbl.cells) ? tbl.cells : [];
            const isDynamic = tbl.dynamicRowsKey === 'indicadores' && tblCells.length >= 2;
            const isLiteralMatrix = tbl.dynamicMode === 'literal_matrix';

            let rowsToRender = tblCells.map((row, rIdx) => ({
              sourceRowIndex: rIdx,
              rowHeightMm: tbl.rowHeightsMm?.[rIdx] ?? 10,
              isHeader: rIdx === 0,
              cells: (Array.isArray(row) ? row : []).map((cell) => ({
                ...cell,
                renderedText: interpolateSampleText(cell.content ?? '', sampleMap, true),
                markVineta: undefined as IndicadorVineta | undefined,
              })),
            }));

            if (isDynamic && rowsToRender[0] && Array.isArray(tblCells[1])) {
              const headerRow = rowsToRender[0];
              const templateRow = tblCells[1];
              const templateRowH = tbl.rowHeightsMm?.[1] ?? 9;

              const dynamicRows = safeIndicadores.map((ind, idx) => ({
                sourceRowIndex: 1,
                rowHeightMm: templateRowH,
                isHeader: false,
                cells: templateRow.map((cell, cIdx) => {
                  let text = '';
                  let markVineta: IndicadorVineta | undefined;
                  const resolvedVineta = normalizeIndicadorVineta(ind?.vineta);
                  const safeDesc = String(ind?.descripcion ?? '').replace(/[\r\n]+/g, ' ').trim();
                  const safeArea = String(ind?.area ?? '');

                  if (isLiteralMatrix) {
                    if (cIdx === 0) text = safeDesc;
                    else if (cIdx === 1) {
                      if (ind?.nivel === 'Iniciado') markVineta = resolvedVineta;
                    } else if (cIdx === 2) {
                      if (ind?.nivel === 'En proceso') markVineta = resolvedVineta;
                    } else if (cIdx === 3) {
                      if (ind?.nivel === 'Alcanzado') markVineta = resolvedVineta;
                    } else if (cIdx === 4) {
                      if (ind?.nivel === 'Destacado') markVineta = resolvedVineta;
                    } else {
                      text = interpolateSampleText(cell.content ?? '', sampleMap, true);
                    }
                  } else {
                    if (cIdx === 0) text = safeArea;
                    else if (cIdx === 1) text = safeDesc;
                    else if (cIdx === 2) text = ind?.nivel || '—';
                    else text = interpolateSampleText(cell.content ?? '', sampleMap, true);
                  }

                  return {
                    ...cell,
                    id: `${ind.id}_${cIdx}`,
                    fillColor: isLiteralMatrix
                      ? '#FFFFFF'
                      : idx % 2 === 1
                        ? '#F8FAFC'
                        : cell.fillColor,
                    renderedText: text,
                    markVineta,
                  };
                }),
              }));
              rowsToRender = [headerRow, ...dynamicRows];
            }

            const hasFooterRow = Boolean(tbl.footerRowLabel);
            const footerVal = tbl.footerRowValueKey
              ? sampleMap[tbl.footerRowValueKey] ?? ''
              : '';
            const footerMinH = mmToPx(tbl.footerRowHeightMm ?? 14, effectiveZoom);

            const dynamicTotalW = isDynamic
              ? tbl.columnWidthsMm.reduce((acc, w) => acc + w, 0)
              : totalW;

            return (
              <div
                key={el.id}
                data-boleta-el="true"
                ref={isDynamic ? dynamicTableRef : undefined}
                className="absolute flex flex-col"
                style={{
                  left,
                  top,
                  width: mmToPx(dynamicTotalW, effectiveZoom),
                }}
              >
                {rowsToRender.map((rowObj, rIdx) => (
                  <div
                    key={rIdx}
                    className="flex w-full items-stretch"
                    style={
                      isDynamic
                        ? { minHeight: mmToPx(rowObj.rowHeightMm, effectiveZoom) }
                        : { height: mmToPx(rowObj.rowHeightMm, effectiveZoom) }
                    }
                  >
                    {rowObj.cells.map((cell, cIdx) => {
                      const isCenterMarkCell =
                        isDynamic && isLiteralMatrix && !rowObj.isHeader && cIdx > 0;
                      const isHeaderCell = rowObj.isHeader && isLiteralMatrix;
                      const resolvedMark =
                        cell.markVineta ??
                        (cell.renderedText.trim() === '✓' ? 'check' : undefined);
                      const isCheckCell = Boolean(resolvedMark);
                      const cellWidthMm = isDynamic
                        ? tbl.columnWidthsMm[cIdx] ??
                          getTableCellWidthMm(tbl, rowObj.sourceRowIndex, cIdx)
                        : getTableCellWidthMm(tbl, rowObj.sourceRowIndex, cIdx);
                      const checkPx = Math.max(
                        9,
                        ptToPx(cell.textStyle.fontSizePt * 1.35, effectiveZoom)
                      );
                      const isSingleLineLiteralHeader =
                        isLiteralMatrix &&
                        rowObj.isHeader &&
                        cIdx > 0 &&
                        !cell.renderedText.includes('\n');
                      return (
                        <div
                          key={cell.id}
                          className={`${
                            isSingleLineLiteralHeader
                              ? 'whitespace-nowrap break-normal'
                              : `whitespace-pre-wrap ${
                                  isHeaderCell || isCenterMarkCell
                                    ? 'break-normal'
                                    : 'break-words'
                                }`
                          } shrink-0 flex ${
                            isCenterMarkCell || isHeaderCell || isCheckCell
                              ? 'items-center justify-center'
                              : 'items-center'
                          }`}
                          style={{
                            width: mmToPx(cellWidthMm, effectiveZoom),
                            minHeight: mmToPx(rowObj.rowHeightMm, effectiveZoom),
                            backgroundColor: cell.fillColor ?? 'transparent',
                            borderTop:
                              rIdx === 0 && borderPx > 0
                                ? `${borderPx}px solid ${tbl.borderColor}`
                                : 'none',
                            borderLeft:
                              cIdx === 0 && borderPx > 0
                                ? `${borderPx}px solid ${tbl.borderColor}`
                                : 'none',
                            borderRight:
                              borderPx > 0
                                ? `${borderPx}px solid ${tbl.borderColor}`
                                : 'none',
                            borderBottom:
                              borderPx > 0
                                ? `${borderPx}px solid ${tbl.borderColor}`
                                : 'none',
                            padding: padPx,
                            fontFamily: mapFpdfFontToCss(cell.textStyle.fontFamily),
                            fontSize: ptToPx(cell.textStyle.fontSizePt, effectiveZoom),
                            fontWeight: cell.textStyle.bold ? 700 : 400,
                            fontStyle: cell.textStyle.italic ? 'italic' : 'normal',
                            textDecoration: cell.textStyle.underline
                              ? 'underline'
                              : 'none',
                            color: cell.textStyle.color,
                            textAlign: textAlignCss(cell.textStyle.align),
                            lineHeight: `${mmToPx(cell.textStyle.lineHeightMm, effectiveZoom)}px`,
                          }}
                        >
                          {resolvedMark ? (
                            <IndicadorVinetaIcon
                              vineta={resolvedMark}
                              sizePx={checkPx}
                              strokeWidth={2.75}
                            />
                          ) : (
                            <span
                              className={`w-full ${
                                isSingleLineLiteralHeader
                                  ? 'whitespace-nowrap'
                                  : 'whitespace-pre-wrap'
                              }`}
                            >
                              {cell.renderedText}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}

                {hasFooterRow && (
                  <div
                    className="w-full whitespace-pre-wrap break-words bg-white"
                    style={{
                      minHeight: footerMinH,
                      borderTop:
                        rowsToRender.length === 0 && borderPx > 0
                          ? `${borderPx}px solid ${tbl.borderColor}`
                          : 'none',
                      borderLeft:
                        borderPx > 0 ? `${borderPx}px solid ${tbl.borderColor}` : 'none',
                      borderRight:
                        borderPx > 0 ? `${borderPx}px solid ${tbl.borderColor}` : 'none',
                      borderBottom:
                        borderPx > 0 ? `${borderPx}px solid ${tbl.borderColor}` : 'none',
                      padding: padPx,
                      fontFamily: mapFpdfFontToCss(
                        tbl.cells[1]?.[0]?.textStyle.fontFamily ?? 'Arial'
                      ),
                      fontSize: ptToPx(
                        tbl.footerRowFontSizePt ??
                          tbl.cells[1]?.[0]?.textStyle.fontSizePt ??
                          8.5,
                        effectiveZoom
                      ),
                      color: '#0F172A',
                      lineHeight: `${mmToPx(tbl.footerRowLineHeightMm ?? 4.0, effectiveZoom)}px`,
                    }}
                  >
                    <strong className="font-bold">{tbl.footerRowLabel}</strong>
                    {footerVal ? ` ${footerVal}` : ''}
                  </div>
                )}
              </div>
            );
          }

          return null;
        })}

        {/* Indicador visual en rojo cuando el contenido sobrepasa el límite de 1 página */}
        {isOverflowing && (
          <>
            <div
              className="absolute left-0 right-0 pointer-events-none bg-red-500/12 border-t-2 border-dashed border-red-600 z-30"
              style={{
                top: pageBottomLimitPx,
                bottom: 0,
              }}
            >
              <span className="inline-block bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-br shadow-xs">
                LÍMITE PÁGINA 1 — Sobrepasa (+{excessMm.toFixed(1)} mm)
              </span>
            </div>
            {exceedsPaperBottom && requiredSheetHeightPx > paperHeightPx + 1 && (
              <div
                className="absolute left-0 right-0 pointer-events-none border-t border-red-700 z-30"
                style={{ top: paperHeightPx }}
              >
                <span className="inline-block float-right bg-red-700 text-white text-[9px] font-semibold px-1.5 py-0.5 rounded-bl">
                  Fin físico hoja ({heightMm.toFixed(0)} mm)
                </span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
