import React, { useEffect, useRef, useState } from 'react';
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
  getPageDimensionsMm,
  getTableCellWidthMm,
  getTableTotalWidthMm,
  interpolateSampleText,
  mapFpdfFontToCss,
  mmToPx,
  ptToPx,
} from '../utils/paperSizes';

interface BoletaPreviewSheetProps {
  template: TemplateDocument;
  plantel: ConfiguracionPlantel;
  estudiante: Estudiante;
  boleta: BoletaInforme;
  zoom?: number;
}

export const BoletaPreviewSheet: React.FC<BoletaPreviewSheetProps> = ({
  template,
  plantel,
  estudiante,
  boleta,
  zoom = 0.72,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const dynamicTableRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(0);
  const [dynamicTableHeightPx, setDynamicTableHeightPx] = useState<number>(0);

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
  }, [boleta.indicadores, boleta.recomendaciones, template, zoom, containerWidth]);

  const { widthMm, heightMm } = getPageDimensionsMm(template.page);
  const baseWidthPx = mmToPx(widthMm, 1);
  const effectiveZoom =
    containerWidth > 40 ? Math.min(zoom, (containerWidth - 4) / baseWidthPx) : zoom;
  const paperWidthPx = mmToPx(widthMm, effectiveZoom);
  const paperHeightPx = mmToPx(heightMm, effectiveZoom);
  const sampleMap = buildBoletaSampleMap(plantel, estudiante, boleta);

  // Calculate dynamic Y shift for elements placed below an expanding dynamic table
  const dynTable = template.elements.find(
    (e) => e.type === 'table' && e.dynamicRowsKey === 'indicadores'
  ) as TableElement | undefined;
  const dynTableThresholdMm = dynTable ? dynTable.yMm + dynTable.heightMm - 2 : Infinity;
  const belowTableElements = dynTable
    ? template.elements.filter(
        (e) => e.id !== dynTable.id && e.yMm >= dynTableThresholdMm
      )
    : [];
  const minBelowYMm =
    belowTableElements.length > 0
      ? Math.min(...belowTableElements.map((e) => e.yMm))
      : Infinity;

  let belowShiftPx = 0;
  if (dynTable && dynamicTableHeightPx > 0 && Number.isFinite(minBelowYMm)) {
    const dynTopPx = mmToPx(dynTable.yMm, effectiveZoom);
    const gapPx = mmToPx(14, effectiveZoom);
    const anchorBelowPx = mmToPx(minBelowYMm, effectiveZoom);
    belowShiftPx = Math.max(0, dynTopPx + dynamicTableHeightPx + gapPx - anchorBelowPx);
  }

  let requiredSheetHeightPx = paperHeightPx;
  if (dynTable && dynamicTableHeightPx > 0) {
    const tableBottomPx = mmToPx(dynTable.yMm, effectiveZoom) + dynamicTableHeightPx;
    let maxBottomPx = tableBottomPx + mmToPx(14, effectiveZoom);
    for (const el of belowTableElements) {
      const bottom =
        mmToPx(el.yMm, effectiveZoom) + belowShiftPx + mmToPx(el.heightMm, effectiveZoom);
      if (bottom > maxBottomPx) maxBottomPx = bottom;
    }
    requiredSheetHeightPx = Math.max(
      paperHeightPx,
      maxBottomPx + mmToPx(12, effectiveZoom)
    );
  }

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
    <div ref={wrapperRef} className="w-full flex justify-center">
      <div
        className="bg-white relative shadow-[0_6px_24px_rgba(15,23,42,0.12)] border border-slate-300 shrink-0"
        style={{ width: paperWidthPx, height: requiredSheetHeightPx }}
      >
        {template.elements.map((el) => {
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
            const isDynamic = tbl.dynamicRowsKey === 'indicadores' && tbl.cells.length >= 2;
            const isLiteralMatrix = tbl.dynamicMode === 'literal_matrix';

            let rowsToRender = tbl.cells.map((row, rIdx) => ({
              sourceRowIndex: rIdx,
              rowHeightMm: tbl.rowHeightsMm[rIdx] ?? 10,
              isHeader: rIdx === 0,
              cells: row.map((cell) => ({
                ...cell,
                renderedText: interpolateSampleText(cell.content, sampleMap, true),
                markVineta: undefined as IndicadorVineta | undefined,
              })),
            }));

            if (isDynamic) {
              const headerRow = rowsToRender[0];
              const templateRow = tbl.cells[1];
              const templateRowH = tbl.rowHeightsMm[1] ?? 9;

              const dynamicRows = boleta.indicadores.map((ind, idx) => ({
                sourceRowIndex: 1,
                rowHeightMm: templateRowH,
                isHeader: false,
                cells: templateRow.map((cell, cIdx) => {
                  let text = '';
                  let markVineta: IndicadorVineta | undefined;
                  const resolvedVineta = normalizeIndicadorVineta(ind.vineta);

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
      </div>
    </div>
  );
};
