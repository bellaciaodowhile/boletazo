import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, Image as ImageIcon } from 'lucide-react';
import {
  CanvasElement,
  PageConfig,
  SelectedCellRef,
  TableElement,
  TextElement,
} from '../types/template';
import {
  PAPER_PRESETS,
  getElementVisualHeightMm,
  getPageDimensionsMm,
  getTableCellWidthMm,
  getTableTotalWidthMm,
  interpolateSampleText,
  mapFpdfFontToCss,
  mmToPx,
  ptToPx,
  pxToMm,
  roundMm,
} from '../utils/paperSizes';

interface CanvasWorkspaceProps {
  page: PageConfig;
  elements: CanvasElement[];
  sampleData: Record<string, string>;
  zoom: number;
  showGrid: boolean;
  previewWithData: boolean;
  selectedId: string | null;
  selectedCell: SelectedCellRef | null;
  onSelectElement: (id: string | null) => void;
  onSelectCell: (cell: SelectedCellRef | null) => void;
  onUpdateElement: (id: string, patch: Partial<CanvasElement>, recordHistory?: boolean) => void;
  onUpdateTextContent: (id: string, content: string) => void;
  onUpdateCellContent: (tableId: string, row: number, col: number, content: string) => void;
  onCommitHistorySnapshot: () => void;
}

type HandleDir = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface DragState {
  mode: 'move' | 'resize' | 'resize-col' | 'resize-cell' | 'resize-footer';
  elementId: string;
  handle?: HandleDir;
  colIndex?: number;
  rowIndex?: number;
  startClientX: number;
  startClientY: number;
  origX: number;
  origY: number;
  origW: number;
  origH: number;
  origBodyH?: number;
  origFooterH?: number;
  origColWidths?: number[];
  origRowHeights?: number[];
  origCellWidth?: number;
  origCells?: TableElement['cells'];
  moved: boolean;
}

function renderFormattedContent(
  raw: string,
  sampleData: Record<string, string>,
  previewWithData: boolean
): React.ReactNode {
  const display = interpolateSampleText(raw, sampleData, previewWithData);
  if (previewWithData) {
    return display;
  }

  // Highlight {{variables}} subtly when showing template placeholders
  const parts = display.split(/(\{\{\s*[a-zA-Z0-9_.-]+\s*\}\})/g);
  return parts.map((part, idx) => {
    if (/^\{\{\s*[a-zA-Z0-9_.-]+\s*\}\}$/.test(part)) {
      return (
        <span
          key={idx}
          className="bg-blue-100/80 text-blue-900 rounded-xs px-0.5 font-mono-code text-[0.92em]"
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const CanvasWorkspace: React.FC<CanvasWorkspaceProps> = ({
  page,
  elements,
  sampleData,
  zoom,
  showGrid,
  previewWithData,
  selectedId,
  selectedCell,
  onSelectElement,
  onSelectCell,
  onUpdateElement,
  onUpdateTextContent,
  onUpdateCellContent,
  onCommitHistorySnapshot,
}) => {
  const { widthMm, heightMm } = getPageDimensionsMm(page);
  const paperWidthPx = mmToPx(widthMm, zoom);
  const paperHeightPx = mmToPx(heightMm, zoom);

  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [editingCell, setEditingCell] = useState<SelectedCellRef | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [activeGuides, setActiveGuides] = useState<{ x: number[]; y: number[] }>({
    x: [],
    y: [],
  });
  const dragRef = useRef<DragState | null>(null);
  const elementsRef = useRef(elements);
  elementsRef.current = elements;
  const pageRef = useRef(page);
  pageRef.current = page;

  useEffect(() => {
    if (selectedId !== editingTextId) {
      setEditingTextId(null);
    }
    if (editingCell && selectedId !== editingCell.elementId) {
      setEditingCell(null);
    }
  }, [selectedId, editingTextId, editingCell]);

  useEffect(() => {
    const SNAP_TOLERANCE_MM = 1.4;

    const getSnapTargets = (excludeId: string) => {
      const m = pageRef.current.margins;
      const xTargets = [0, m.left, widthMm / 2, widthMm - m.right, widthMm];
      const yTargets = [0, m.top, heightMm / 2, heightMm - m.bottom, heightMm];
      for (const other of elementsRef.current) {
        if (other.id === excludeId) continue;
        const otherW =
          other.type === 'table'
            ? getTableTotalWidthMm(other as TableElement)
            : other.widthMm;
        const otherH = getElementVisualHeightMm(other);
        xTargets.push(other.xMm, other.xMm + otherW / 2, other.xMm + otherW);
        yTargets.push(other.yMm, other.yMm + otherH / 2, other.yMm + otherH);
      }
      return { xTargets, yTargets };
    };

    const findBestSnap = (
      anchors: number[],
      targets: number[]
    ): { delta: number; guide: number } | null => {
      let bestDelta = 0;
      let bestGuide = 0;
      let bestDist = SNAP_TOLERANCE_MM;
      for (const anchor of anchors) {
        for (const t of targets) {
          const d = Math.abs(t - anchor);
          if (d < bestDist) {
            bestDist = d;
            bestDelta = t - anchor;
            bestGuide = t;
          }
        }
      }
      return bestDist < SNAP_TOLERANCE_MM
        ? { delta: bestDelta, guide: roundMm(bestGuide) }
        : null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const current = dragRef.current;
      if (!current) return;

      const dxMm = pxToMm(e.clientX - current.startClientX, zoom);
      const dyMm = pxToMm(e.clientY - current.startClientY, zoom);

      if (Math.abs(dxMm) > 0.2 || Math.abs(dyMm) > 0.2) {
        current.moved = true;
      }

      const snapGrid = (val: number) =>
        showGrid && !e.altKey ? Math.round(val * 2) / 2 : roundMm(val);
      const allowAlignSnap = !e.altKey;
      const { xTargets, yTargets } = getSnapTargets(current.elementId);

      if (current.mode === 'move') {
        let nextX = Math.max(0, Math.min(widthMm - 4, snapGrid(current.origX + dxMm)));
        let nextY = Math.max(0, Math.min(heightMm + 30, snapGrid(current.origY + dyMm)));
        const gx: number[] = [];
        const gy: number[] = [];

        if (allowAlignSnap) {
          const rawX = roundMm(current.origX + dxMm);
          const rawY = roundMm(current.origY + dyMm);
          const sx = findBestSnap(
            [rawX, rawX + current.origW / 2, rawX + current.origW],
            xTargets
          );
          if (sx) {
            nextX = Math.max(0, Math.min(widthMm - 4, roundMm(rawX + sx.delta)));
            gx.push(sx.guide);
          }
          const sy = findBestSnap(
            [rawY, rawY + current.origH / 2, rawY + current.origH],
            yTargets
          );
          if (sy) {
            nextY = Math.max(0, Math.min(heightMm + 30, roundMm(rawY + sy.delta)));
            gy.push(sy.guide);
          }
        }
        setActiveGuides({ x: gx, y: gy });
        onUpdateElement(current.elementId, { xMm: nextX, yMm: nextY }, false);
      } else if (
        current.mode === 'resize-col' &&
        typeof current.colIndex === 'number' &&
        current.origColWidths
      ) {
        const cIdx = current.colIndex;
        const baseColW = current.origColWidths[cIdx] ?? 20;
        const prefixW = current.origColWidths
          .slice(0, cIdx)
          .reduce((a, b) => a + b, 0);
        let nextColW = Math.max(4, snapGrid(baseColW + dxMm));
        const gx: number[] = [];
        if (allowAlignSnap) {
          const rawRight = current.origX + prefixW + baseColW + dxMm;
          const sx = findBestSnap([rawRight], xTargets);
          if (sx) {
            nextColW = Math.max(4, roundMm(sx.guide - current.origX - prefixW));
            gx.push(sx.guide);
          }
        }
        setActiveGuides({ x: gx, y: [] });
        const nextColWidths = current.origColWidths.map((w, idx) =>
          idx === cIdx ? nextColW : w
        );
        const cells = current.origCells ?? [];
        const colSum = nextColWidths.reduce((a, b) => a + b, 0);
        const maxRowSum = cells.reduce(
          (maxW, row) =>
            Math.max(
              maxW,
              row.reduce(
                (s, cell, ci) => s + (cell.widthMm ?? nextColWidths[ci] ?? 30),
                0
              )
            ),
          0
        );
        onUpdateElement(
          current.elementId,
          {
            columnWidthsMm: nextColWidths,
            widthMm: roundMm(Math.max(colSum, maxRowSum)),
          } as Partial<TableElement>,
          false
        );
      } else if (
        current.mode === 'resize-cell' &&
        typeof current.rowIndex === 'number' &&
        typeof current.colIndex === 'number' &&
        current.origCells &&
        current.origColWidths
      ) {
        const rIdx = current.rowIndex;
        const cIdx = current.colIndex;
        const baseCellW = current.origCellWidth ?? current.origColWidths[cIdx] ?? 20;
        const prefixCellW = current.origCells[rIdx]
          .slice(0, cIdx)
          .reduce((acc, cell, ci) => acc + (cell.widthMm ?? current.origColWidths![ci] ?? 20), 0);
        let nextCellW = Math.max(4, snapGrid(baseCellW + dxMm));
        const gx: number[] = [];
        if (allowAlignSnap) {
          const rawRight = current.origX + prefixCellW + baseCellW + dxMm;
          const sx = findBestSnap([rawRight], xTargets);
          if (sx) {
            nextCellW = Math.max(4, roundMm(sx.guide - current.origX - prefixCellW));
            gx.push(sx.guide);
          }
        }
        setActiveGuides({ x: gx, y: [] });
        const nextCells = current.origCells.map((row, ri) =>
          ri === rIdx
            ? row.map((cell, ci) =>
                ci === cIdx ? { ...cell, widthMm: roundMm(nextCellW) } : cell
              )
            : row
        );
        const colSum = current.origColWidths.reduce((a, b) => a + b, 0);
        const maxRowSum = nextCells.reduce(
          (maxW, row) =>
            Math.max(
              maxW,
              row.reduce(
                (s, cell, ci) => s + (cell.widthMm ?? current.origColWidths![ci] ?? 30),
                0
              )
            ),
          0
        );
        onUpdateElement(
          current.elementId,
          {
            cells: nextCells,
            widthMm: roundMm(Math.max(colSum, maxRowSum)),
          } as Partial<TableElement>,
          false
        );
      } else if (
        current.mode === 'resize-footer' &&
        typeof current.origFooterH === 'number' &&
        typeof current.origBodyH === 'number'
      ) {
        let nextFooterH = Math.max(6, snapGrid(current.origFooterH + dyMm));
        const gy: number[] = [];
        if (allowAlignSnap) {
          const rawBottom = current.origY + current.origBodyH + current.origFooterH + dyMm;
          const sy = findBestSnap([rawBottom], yTargets);
          if (sy) {
            nextFooterH = Math.max(
              6,
              roundMm(sy.guide - current.origY - current.origBodyH)
            );
            gy.push(sy.guide);
          }
        }
        setActiveGuides({ x: [], y: gy });
        onUpdateElement(
          current.elementId,
          { footerRowHeightMm: roundMm(nextFooterH) } as Partial<TableElement>,
          false
        );
      } else if (current.mode === 'resize' && current.handle) {
        const dir = current.handle;
        let nextX = current.origX;
        let nextY = current.origY;
        let nextW = current.origW;
        let nextH = current.origH;
        const minW = current.origColWidths ? 4 * Math.max(1, current.origColWidths.length) : 6;
        const minH = current.origRowHeights ? 4 * Math.max(1, current.origRowHeights.length) + (current.origFooterH ? 6 : 0) : 2;
        const gx: number[] = [];
        const gy: number[] = [];

        if (dir.includes('e')) {
          nextW = Math.max(minW, snapGrid(current.origW + dxMm));
          if (allowAlignSnap) {
            const sx = findBestSnap([current.origX + current.origW + dxMm], xTargets);
            if (sx) {
              nextW = Math.max(minW, roundMm(sx.guide - current.origX));
              gx.push(sx.guide);
            }
          }
        }
        if (dir.includes('s')) {
          nextH = Math.max(minH, snapGrid(current.origH + dyMm));
          if (allowAlignSnap) {
            const sy = findBestSnap([current.origY + current.origH + dyMm], yTargets);
            if (sy) {
              nextH = Math.max(minH, roundMm(sy.guide - current.origY));
              gy.push(sy.guide);
            }
          }
        }
        if (dir.includes('w')) {
          let proposedW = Math.max(minW, snapGrid(current.origW - dxMm));
          if (allowAlignSnap) {
            const sx = findBestSnap([current.origX + dxMm], xTargets);
            if (sx) {
              proposedW = Math.max(minW, roundMm(current.origX + current.origW - sx.guide));
              gx.push(sx.guide);
            }
          }
          nextX = roundMm(current.origX + (current.origW - proposedW));
          nextW = proposedW;
        }
        if (dir.includes('n')) {
          let proposedH = Math.max(minH, snapGrid(current.origH - dyMm));
          if (allowAlignSnap) {
            const sy = findBestSnap([current.origY + dyMm], yTargets);
            if (sy) {
              proposedH = Math.max(minH, roundMm(current.origY + current.origH - sy.guide));
              gy.push(sy.guide);
            }
          }
          nextY = roundMm(current.origY + (current.origH - proposedH));
          nextH = proposedH;
        }

        setActiveGuides({ x: gx, y: gy });

        const patch: Partial<CanvasElement> = {
          xMm: Math.max(0, nextX),
          yMm: Math.max(0, nextY),
          widthMm: roundMm(nextW),
          heightMm: roundMm(nextH),
        };

        if (current.origColWidths && current.origRowHeights) {
          const scaleX = nextW / Math.max(1, current.origW);
          const scaleY = nextH / Math.max(1, current.origH);
          const scaledColWidths = current.origColWidths.map((cw) =>
            Math.max(4, roundMm(cw * scaleX))
          );
          // Adjust largest column to eliminate rounding drift so table stays exact
          const colSum = scaledColWidths.reduce((a, b) => a + b, 0);
          const colDiff = roundMm(nextW - colSum);
          if (Math.abs(colDiff) > 0.01 && scaledColWidths.length > 0) {
            let maxIdx = 0;
            for (let i = 1; i < scaledColWidths.length; i++) {
              if (scaledColWidths[i] > scaledColWidths[maxIdx]) maxIdx = i;
            }
            scaledColWidths[maxIdx] = Math.max(
              4,
              roundMm(scaledColWidths[maxIdx] + colDiff)
            );
          }

          const scaledRowHeights = current.origRowHeights.map((rh) =>
            Math.max(4, roundMm(rh * scaleY))
          );
          const nextBodyH = roundMm(scaledRowHeights.reduce((a, b) => a + b, 0));

          (patch as Partial<TableElement>).columnWidthsMm = scaledColWidths;
          (patch as Partial<TableElement>).rowHeightsMm = scaledRowHeights;
          patch.heightMm = nextBodyH;
          if (typeof current.origFooterH === 'number' && current.origFooterH > 0) {
            (patch as Partial<TableElement>).footerRowHeightMm = Math.max(
              6,
              roundMm(current.origFooterH * scaleY)
            );
          }
          if (current.origCells) {
            (patch as Partial<TableElement>).cells = current.origCells.map((row) =>
              row.map((cell) =>
                typeof cell.widthMm === 'number'
                  ? { ...cell, widthMm: Math.max(4, roundMm(cell.widthMm * scaleX)) }
                  : cell
              )
            );
          }
        }

        onUpdateElement(current.elementId, patch, false);
      }
    };

    const handlePointerUp = () => {
      if (dragRef.current) {
        const wasMoved = dragRef.current.moved;
        dragRef.current = null;
        setDragState(null);
        setActiveGuides({ x: [], y: [] });
        if (wasMoved) {
          onCommitHistorySnapshot();
        }
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [zoom, showGrid, widthMm, heightMm, onUpdateElement, onCommitHistorySnapshot]);

  const startMove = (e: React.PointerEvent, el: CanvasElement) => {
    if (el.locked) {
      onSelectElement(el.id);
      return;
    }
    if (editingTextId === el.id) return;
    if (editingCell && editingCell.elementId === el.id) return;

    e.stopPropagation();
    onSelectElement(el.id);
    if (el.type !== 'table') {
      onSelectCell(null);
    }

    const visualW =
      el.type === 'table' ? getTableTotalWidthMm(el as TableElement) : el.widthMm;
    const visualH = getElementVisualHeightMm(el);

    const state: DragState = {
      mode: 'move',
      elementId: el.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: el.xMm,
      origY: el.yMm,
      origW: visualW,
      origH: visualH,
      moved: false,
    };
    dragRef.current = state;
    setDragState(state);
  };

  const startResize = (e: React.PointerEvent, el: CanvasElement, handle: HandleDir) => {
    if (el.locked) return;
    e.stopPropagation();
    e.preventDefault();
    const isTbl = el.type === 'table';
    const tbl = isTbl ? (el as TableElement) : null;
    const origW = tbl ? getTableTotalWidthMm(tbl) : el.widthMm;
    const origBodyH = tbl ? tbl.rowHeightsMm.reduce((a, b) => a + b, 0) : el.heightMm;
    const origFooterH = tbl && tbl.footerRowLabel ? tbl.footerRowHeightMm ?? 14 : 0;
    const state: DragState = {
      mode: 'resize',
      elementId: el.id,
      handle,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: el.xMm,
      origY: el.yMm,
      origW,
      origH: origBodyH + origFooterH,
      origBodyH: tbl ? origBodyH : undefined,
      origFooterH: tbl && tbl.footerRowLabel ? origFooterH : undefined,
      origColWidths: tbl ? [...tbl.columnWidthsMm] : undefined,
      origRowHeights: tbl ? [...tbl.rowHeightsMm] : undefined,
      origCells: tbl ? tbl.cells : undefined,
      moved: false,
    };
    dragRef.current = state;
    setDragState(state);
  };

  const startResizeColumn = (
    e: React.PointerEvent,
    table: TableElement,
    colIndex: number
  ) => {
    if (table.locked) return;
    e.stopPropagation();
    e.preventDefault();
    const state: DragState = {
      mode: 'resize-col',
      elementId: table.id,
      colIndex,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: table.xMm,
      origY: table.yMm,
      origW: getTableTotalWidthMm(table),
      origH: table.heightMm,
      origColWidths: [...table.columnWidthsMm],
      origCells: table.cells,
      moved: false,
    };
    dragRef.current = state;
    setDragState(state);
  };

  const startResizeCell = (
    e: React.PointerEvent,
    table: TableElement,
    rowIndex: number,
    colIndex: number
  ) => {
    if (table.locked) return;
    e.stopPropagation();
    e.preventDefault();
    const state: DragState = {
      mode: 'resize-cell',
      elementId: table.id,
      rowIndex,
      colIndex,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: table.xMm,
      origY: table.yMm,
      origW: getTableTotalWidthMm(table),
      origH: table.heightMm,
      origColWidths: [...table.columnWidthsMm],
      origCellWidth: getTableCellWidthMm(table, rowIndex, colIndex),
      origCells: table.cells,
      moved: false,
    };
    dragRef.current = state;
    setDragState(state);
  };

  const startResizeFooter = (e: React.PointerEvent, table: TableElement) => {
    if (table.locked) return;
    e.stopPropagation();
    e.preventDefault();
    const origBodyH = table.rowHeightsMm.reduce((a, b) => a + b, 0);
    const origFooterH = table.footerRowHeightMm ?? 14;
    const state: DragState = {
      mode: 'resize-footer',
      elementId: table.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: table.xMm,
      origY: table.yMm,
      origW: getTableTotalWidthMm(table),
      origH: origBodyH + origFooterH,
      origBodyH,
      origFooterH,
      moved: false,
    };
    dragRef.current = state;
    setDragState(state);
  };

  const renderResizeHandles = (el: CanvasElement) => {
    if (selectedId !== el.id || el.locked || editingTextId === el.id) return null;

    const handles: Array<{ dir: HandleDir; className: string }> =
      el.type === 'line'
        ? [
            { dir: 'w', className: '-left-1.5 top-1/2 -translate-y-1/2 cursor-ew-resize' },
            { dir: 'e', className: '-right-1.5 top-1/2 -translate-y-1/2 cursor-ew-resize' },
          ]
        : [
            { dir: 'nw', className: '-left-1.5 -top-1.5 cursor-nwse-resize' },
            { dir: 'n', className: 'left-1/2 -translate-x-1/2 -top-1.5 cursor-ns-resize' },
            { dir: 'ne', className: '-right-1.5 -top-1.5 cursor-nesw-resize' },
            { dir: 'e', className: '-right-1.5 top-1/2 -translate-y-1/2 cursor-ew-resize' },
            { dir: 'se', className: '-right-1.5 -bottom-1.5 cursor-nwse-resize' },
            { dir: 's', className: 'left-1/2 -translate-x-1/2 -bottom-1.5 cursor-ns-resize' },
            { dir: 'sw', className: '-left-1.5 -bottom-1.5 cursor-nesw-resize' },
            { dir: 'w', className: '-left-1.5 top-1/2 -translate-y-1/2 cursor-ew-resize' },
          ];

    return handles.map((h) => (
      <div
        key={h.dir}
        onPointerDown={(e) => startResize(e, el, h.dir)}
        className={`absolute w-3.5 h-3.5 sm:w-3 sm:h-3 bg-white border-2 border-blue-700 rounded-xs z-30 touch-none ${h.className}`}
      />
    ));
  };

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

  // Ruler ticks every 10mm
  const xTicks = Array.from({ length: Math.floor(widthMm / 10) + 1 }, (_, i) => i * 10);
  const yTicks = Array.from({ length: Math.floor(heightMm / 10) + 1 }, (_, i) => i * 10);

  const selectedElement = elements.find((el) => el.id === selectedId) ?? null;
  const presetInfo = PAPER_PRESETS[page.preset] ?? PAPER_PRESETS.a4;
  const pageBottomLimitMm = heightMm - Math.max(10, page.margins.bottom);
  const pageBottomLimitPx = mmToPx(pageBottomLimitMm, zoom);
  const maxElementBottomMm = elements.reduce(
    (maxB, el) => Math.max(maxB, el.yMm + getElementVisualHeightMm(el)),
    0
  );
  const isTemplateOverflowing = maxElementBottomMm > pageBottomLimitMm + 0.5;
  const templateExcessMm = isTemplateOverflowing
    ? roundMm(Math.max(0.1, maxElementBottomMm - pageBottomLimitMm))
    : 0;
  const sheetRenderHeightPx = isTemplateOverflowing
    ? Math.max(paperHeightPx, mmToPx(maxElementBottomMm + 10, zoom))
    : paperHeightPx;

  return (
    <main
      className="flex-1 overflow-auto drafting-desk-bg relative flex flex-col items-center p-3 sm:p-6 md:p-8 select-none"
      onPointerDown={() => {
        onSelectElement(null);
        onSelectCell(null);
        setEditingTextId(null);
        setEditingCell(null);
      }}
    >
      {isTemplateOverflowing && (
        <div
          role="alert"
          className="mb-3 ml-6 flex items-center gap-2 px-3 py-2 rounded-md border border-red-300 bg-red-50 text-red-900 text-xs shadow-xs"
          style={{ width: paperWidthPx }}
        >
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          <span>
            <strong className="font-semibold text-red-800">
              ¡Sobrepasa 1 página (+{templateExcessMm.toFixed(1)} mm)!
            </strong>{' '}
            Uno o más elementos exceden el límite de la Página 1 ({pageBottomLimitMm.toFixed(1)} mm).
            Súbelos o reduce el alto para mantener la boleta en una sola hoja.
          </span>
        </div>
      )}

      {/* Contenedor con reglas milimétricas */}
      <div className="relative flex flex-col items-start">
        {/* Regla superior (mm) */}
        <div
          className="ml-6 h-5 bg-white/90 border border-b-0 border-slate-300 relative overflow-hidden shrink-0"
          style={{ width: paperWidthPx }}
        >
          {xTicks.map((mm) => (
            <div
              key={mm}
              className="absolute bottom-0 border-l border-slate-300"
              style={{
                left: mmToPx(mm, zoom),
                height: mm % 50 === 0 ? 12 : 6,
              }}
            >
              {mm % 20 === 0 && (
                <span className="absolute -top-2.5 left-0.5 text-[9px] font-mono-code text-slate-500 tabular-nums">
                  {mm}
                </span>
              )}
            </div>
          ))}
        </div>

        <div className="flex items-start">
          {/* Regla izquierda (mm) */}
          <div
            className="w-6 bg-white/90 border border-r-0 border-slate-300 relative overflow-hidden shrink-0"
            style={{ height: sheetRenderHeightPx }}
          >
            {yTicks.map((mm) => (
              <div
                key={mm}
                className="absolute right-0 border-t border-slate-300"
                style={{
                  top: mmToPx(mm, zoom),
                  width: mm % 50 === 0 ? 12 : 6,
                }}
              >
                {mm % 20 === 0 && mm > 0 && (
                  <span className="absolute top-0.5 left-0.5 text-[8px] font-mono-code text-slate-500 tabular-nums leading-none">
                    {mm}
                  </span>
                )}
              </div>
            ))}
          </div>

          {/* Hoja física Carta / Oficio */}
          <div
            className={`bg-white relative shadow-[0_8px_30px_rgba(15,23,42,0.12)] border shrink-0 ${
              isTemplateOverflowing ? 'border-red-500 ring-1 ring-red-400' : 'border-slate-300'
            }`}
            style={{
              width: paperWidthPx,
              height: sheetRenderHeightPx,
            }}
            onPointerDown={(e) => {
              e.stopPropagation();
              onSelectElement(null);
              onSelectCell(null);
              setEditingTextId(null);
              setEditingCell(null);
            }}
          >
            {/* Cuadrícula milimétrica opcional (5mm) */}
            {showGrid && (
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  backgroundImage: `linear-gradient(to right, rgba(148,163,184,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.14) 1px, transparent 1px)`,
                  backgroundSize: `${mmToPx(5, zoom)}px ${mmToPx(5, zoom)}px`,
                }}
              />
            )}

            {/* Guías de márgenes */}
            {showGrid && (
              <div
                className="absolute pointer-events-none border border-dashed border-blue-300/70"
                style={{
                  left: mmToPx(page.margins.left, zoom),
                  top: mmToPx(page.margins.top, zoom),
                  right: mmToPx(page.margins.right, zoom),
                  bottom: mmToPx(page.margins.bottom, zoom),
                }}
              />
            )}

            {/* Elementos del lienzo */}
            {elements.map((el) => {
              const isSelected = selectedId === el.id;
              const left = mmToPx(el.xMm, zoom);
              const top = mmToPx(el.yMm, zoom);
              const width = mmToPx(el.widthMm, zoom);
              const height = mmToPx(el.heightMm, zoom);

              if (el.type === 'text') {
                const textEl = el as TextElement;
                const isEditing = editingTextId === el.id;
                const padPx = mmToPx(textEl.appearance.paddingMm, zoom);
                const borderPx =
                  textEl.appearance.borderWidthMm > 0
                    ? Math.max(1, mmToPx(textEl.appearance.borderWidthMm, zoom))
                    : 0;

                return (
                  <div
                    key={el.id}
                    onPointerDown={(e) => startMove(e, el)}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (!el.locked) {
                        onSelectElement(el.id);
                        setEditingTextId(el.id);
                      }
                    }}
                    className={`absolute group ${
                      isSelected
                        ? 'outline-2 outline-blue-700 z-20 touch-none'
                        : 'hover:outline-1 hover:outline-blue-400/70 z-10'
                    }`}
                    style={{
                      left,
                      top,
                      width,
                      height,
                      backgroundColor: textEl.appearance.fillColor ?? 'transparent',
                      border:
                        borderPx > 0
                          ? `${borderPx}px solid ${textEl.appearance.borderColor}`
                          : 'none',
                      padding: padPx,
                      cursor: isEditing ? 'text' : el.locked ? 'default' : 'move',
                    }}
                  >
                    {isEditing ? (
                      <textarea
                        autoFocus
                        value={textEl.content}
                        onChange={(e) => onUpdateTextContent(el.id, e.target.value)}
                        onBlur={() => setEditingTextId(null)}
                        onPointerDown={(e) => e.stopPropagation()}
                        className="w-full h-full resize-none bg-transparent outline-none p-0 m-0 overflow-auto"
                        style={{
                          fontFamily: mapFpdfFontToCss(textEl.textStyle.fontFamily),
                          fontSize: ptToPx(textEl.textStyle.fontSizePt, zoom),
                          fontWeight: textEl.textStyle.bold ? 700 : 400,
                          fontStyle: textEl.textStyle.italic ? 'italic' : 'normal',
                          textDecoration: textEl.textStyle.underline ? 'underline' : 'none',
                          color: textEl.textStyle.color,
                          textAlign: textAlignCss(textEl.textStyle.align),
                          lineHeight: `${mmToPx(textEl.textStyle.lineHeightMm, zoom)}px`,
                        }}
                      />
                    ) : (
                      <div
                        className="w-full h-full overflow-hidden whitespace-pre-wrap break-words"
                        style={{
                          fontFamily: mapFpdfFontToCss(textEl.textStyle.fontFamily),
                          fontSize: ptToPx(textEl.textStyle.fontSizePt, zoom),
                          fontWeight: textEl.textStyle.bold ? 700 : 400,
                          fontStyle: textEl.textStyle.italic ? 'italic' : 'normal',
                          textDecoration: textEl.textStyle.underline ? 'underline' : 'none',
                          color: textEl.textStyle.color,
                          textAlign: textAlignCss(textEl.textStyle.align),
                          lineHeight: `${mmToPx(textEl.textStyle.lineHeightMm, zoom)}px`,
                        }}
                      >
                        {renderFormattedContent(
                          textEl.content,
                          sampleData,
                          previewWithData
                        )}
                      </div>
                    )}
                    {renderResizeHandles(el)}
                  </div>
                );
              }

              if (el.type === 'image') {
                const borderPx =
                  el.borderWidthMm > 0
                    ? Math.max(1, mmToPx(el.borderWidthMm, zoom))
                    : 0;
                return (
                  <div
                    key={el.id}
                    onPointerDown={(e) => startMove(e, el)}
                    className={`absolute ${
                      isSelected
                        ? 'outline-2 outline-blue-700 z-20 touch-none'
                        : 'hover:outline-1 hover:outline-blue-400/70 z-10'
                    }`}
                    style={{
                      left,
                      top,
                      width,
                      height,
                      border:
                        borderPx > 0
                          ? `${borderPx}px solid ${el.borderColor}`
                          : 'none',
                      cursor: el.locked ? 'default' : 'move',
                    }}
                  >
                    {el.src ? (
                      <img
                        src={el.src}
                        alt={el.name}
                        referrerPolicy="no-referrer"
                        draggable={false}
                        className={`w-full h-full pointer-events-none ${
                          el.preserveAspectRatio ? 'object-contain' : 'object-fill'
                        }`}
                      />
                    ) : (
                      <div className="w-full h-full bg-slate-100 border border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-400 gap-1">
                        <ImageIcon className="w-6 h-6" />
                        <span className="text-[10px] font-mono-code px-1 text-center truncate max-w-full">
                          {el.phpPathOverride || 'Sin imagen'}
                        </span>
                      </div>
                    )}
                    {renderResizeHandles(el)}
                  </div>
                );
              }

              if (el.type === 'line') {
                return (
                  <div
                    key={el.id}
                    onPointerDown={(e) => startMove(e, el)}
                    className={`absolute flex items-center ${
                      isSelected
                        ? 'outline-1 outline-blue-700 z-20 touch-none'
                        : 'hover:outline-1 hover:outline-blue-400/70 z-10'
                    }`}
                    style={{
                      left,
                      top: top - 4,
                      width,
                      height: Math.max(8, height),
                      cursor: el.locked ? 'default' : 'move',
                    }}
                  >
                    <div
                      className="w-full"
                      style={{
                        height: Math.max(1, mmToPx(el.strokeWidthMm, zoom)),
                        backgroundColor: el.strokeColor,
                      }}
                    />
                    {renderResizeHandles(el)}
                  </div>
                );
              }

              if (el.type === 'rect') {
                return (
                  <div
                    key={el.id}
                    onPointerDown={(e) => startMove(e, el)}
                    className={`absolute ${
                      isSelected
                        ? 'outline-2 outline-blue-700 z-20 touch-none'
                        : 'hover:outline-1 hover:outline-blue-400/70 z-10'
                    }`}
                    style={{
                      left,
                      top,
                      width,
                      height,
                      backgroundColor: el.fillColor ?? 'transparent',
                      border:
                        el.strokeWidthMm > 0
                          ? `${Math.max(1, mmToPx(el.strokeWidthMm, zoom))}px solid ${el.strokeColor}`
                          : 'none',
                      cursor: el.locked ? 'default' : 'move',
                    }}
                  >
                    {renderResizeHandles(el)}
                  </div>
                );
              }

              if (el.type === 'table') {
                const tableEl = el as TableElement;
                const totalW = getTableTotalWidthMm(tableEl);
                const totalH = tableEl.rowHeightsMm.reduce((acc, h) => acc + h, 0);
                const footerH = tableEl.footerRowLabel
                  ? mmToPx(tableEl.footerRowHeightMm ?? 14, zoom)
                  : 0;
                const borderPx =
                  tableEl.borderWidthMm > 0
                    ? Math.max(1, mmToPx(tableEl.borderWidthMm, zoom))
                    : 0;
                const padPx = mmToPx(tableEl.cellPaddingMm, zoom);

                return (
                  <div
                    key={el.id}
                    onPointerDown={(e) => startMove(e, el)}
                    className={`absolute ${
                      isSelected
                        ? 'outline-2 outline-blue-700 z-20 touch-none'
                        : 'hover:outline-1 hover:outline-blue-400/70 z-10'
                    }`}
                    style={{
                      left,
                      top,
                      width: mmToPx(totalW, zoom),
                      height: mmToPx(totalH, zoom) + footerH,
                      cursor: el.locked ? 'default' : 'move',
                    }}
                  >
                    <div className="flex flex-col w-full h-full relative">
                      {/* Tiradores superiores para ajustar el ancho de cada columna */}
                      {isSelected &&
                        !el.locked &&
                        tableEl.columnWidthsMm.map((_, cIdx) => {
                          const offsetMm = tableEl.columnWidthsMm
                            .slice(0, cIdx + 1)
                            .reduce((a, b) => a + b, 0);
                          return (
                            <div
                              key={`col_handle_${cIdx}`}
                              title={`Arrastrar para cambiar ancho de columna ${cIdx + 1}`}
                              onPointerDown={(e) => startResizeColumn(e, tableEl, cIdx)}
                              className="absolute -top-2.5 w-2.5 h-3.5 -translate-x-1/2 bg-blue-600 hover:bg-blue-800 border border-white rounded-xs cursor-col-resize z-30 touch-none shadow-xs"
                              style={{ left: mmToPx(offsetMm, zoom) }}
                            />
                          );
                        })}

                      {tableEl.cells.map((row, rIdx) => {
                        const rowH = mmToPx(tableEl.rowHeightsMm[rIdx] ?? 8, zoom);
                        return (
                          <div key={rIdx} className="flex w-full" style={{ height: rowH }}>
                            {row.map((cell, cIdx) => {
                              const cellWidthMm = getTableCellWidthMm(tableEl, rIdx, cIdx);
                              const colW = mmToPx(cellWidthMm, zoom);
                              const isCellSelected =
                                selectedCell?.elementId === el.id &&
                                selectedCell.row === rIdx &&
                                selectedCell.col === cIdx;
                              const isCellEditing =
                                editingCell?.elementId === el.id &&
                                editingCell.row === rIdx &&
                                editingCell.col === cIdx;
                              const resolvedCellText = interpolateSampleText(
                                cell.content,
                                sampleData,
                                previewWithData
                              ).trim();
                              const isCheckCell = resolvedCellText === '✓';
                              const isCentered = cell.textStyle.align === 'C';
                              const checkPx = Math.max(
                                9,
                                ptToPx(cell.textStyle.fontSizePt * 1.35, zoom)
                              );
                              const isSingleLineLiteralHeader =
                                tableEl.dynamicMode === 'literal_matrix' &&
                                rIdx === 0 &&
                                cIdx > 0 &&
                                !cell.content.includes('\n');

                              return (
                                <div
                                  key={cell.id}
                                  onPointerDown={(e) => {
                                    // Select cell on click while still allowing drag if pointer moves
                                    onSelectElement(el.id);
                                    onSelectCell({ elementId: el.id, row: rIdx, col: cIdx });
                                    if (!isCellEditing) {
                                      startMove(e, el);
                                    } else {
                                      e.stopPropagation();
                                    }
                                  }}
                                  onDoubleClick={(e) => {
                                    e.stopPropagation();
                                    if (!el.locked) {
                                      onSelectElement(el.id);
                                      onSelectCell({ elementId: el.id, row: rIdx, col: cIdx });
                                      setEditingCell({ elementId: el.id, row: rIdx, col: cIdx });
                                    }
                                  }}
                                  className={`relative shrink-0 ${
                                    isCellSelected ? 'ring-2 ring-inset ring-blue-600 z-10' : 'overflow-hidden'
                                  }`}
                                  style={{
                                    width: colW,
                                    height: rowH,
                                    backgroundColor: cell.fillColor ?? 'transparent',
                                    borderTop:
                                      rIdx === 0 && borderPx > 0
                                        ? `${borderPx}px solid ${tableEl.borderColor}`
                                        : 'none',
                                    borderLeft:
                                      cIdx === 0 && borderPx > 0
                                        ? `${borderPx}px solid ${tableEl.borderColor}`
                                        : 'none',
                                    borderRight:
                                      borderPx > 0
                                        ? `${borderPx}px solid ${tableEl.borderColor}`
                                        : 'none',
                                    borderBottom:
                                      borderPx > 0
                                        ? `${borderPx}px solid ${tableEl.borderColor}`
                                        : 'none',
                                    padding: padPx,
                                  }}
                                >
                                  {isCellEditing ? (
                                    <textarea
                                      autoFocus
                                      value={cell.content}
                                      onChange={(e) =>
                                        onUpdateCellContent(el.id, rIdx, cIdx, e.target.value)
                                      }
                                      onBlur={() => setEditingCell(null)}
                                      onPointerDown={(e) => e.stopPropagation()}
                                      className="w-full h-full resize-none bg-transparent outline-none p-0 m-0 overflow-auto"
                                      style={{
                                        fontFamily: mapFpdfFontToCss(cell.textStyle.fontFamily),
                                        fontSize: ptToPx(cell.textStyle.fontSizePt, zoom),
                                        fontWeight: cell.textStyle.bold ? 700 : 400,
                                        fontStyle: cell.textStyle.italic ? 'italic' : 'normal',
                                        textDecoration: cell.textStyle.underline
                                          ? 'underline'
                                          : 'none',
                                        color: cell.textStyle.color,
                                        textAlign: textAlignCss(cell.textStyle.align),
                                        lineHeight: `${mmToPx(cell.textStyle.lineHeightMm, zoom)}px`,
                                      }}
                                    />
                                  ) : (
                                    <div
                                      className={`w-full h-full overflow-hidden ${
                                        isSingleLineLiteralHeader
                                          ? 'whitespace-nowrap break-normal flex items-center justify-center'
                                          : `whitespace-pre-wrap ${
                                              isCentered
                                                ? 'break-normal flex items-center justify-center'
                                                : 'break-words'
                                            }`
                                      }`}
                                      style={{
                                        fontFamily: mapFpdfFontToCss(cell.textStyle.fontFamily),
                                        fontSize: ptToPx(cell.textStyle.fontSizePt, zoom),
                                        fontWeight: cell.textStyle.bold ? 700 : 400,
                                        fontStyle: cell.textStyle.italic ? 'italic' : 'normal',
                                        textDecoration: cell.textStyle.underline
                                          ? 'underline'
                                          : 'none',
                                        color: cell.textStyle.color,
                                        textAlign: textAlignCss(cell.textStyle.align),
                                        lineHeight: `${mmToPx(cell.textStyle.lineHeightMm, zoom)}px`,
                                      }}
                                    >
                                      {isCheckCell ? (
                                        <Check
                                          aria-label="Marcado"
                                          className="shrink-0"
                                          style={{
                                            width: checkPx,
                                            height: checkPx,
                                            strokeWidth: 2.75,
                                          }}
                                        />
                                      ) : isCentered ? (
                                        <span
                                          className={`w-full ${
                                            isSingleLineLiteralHeader ? 'whitespace-nowrap' : ''
                                          }`}
                                        >
                                          {renderFormattedContent(
                                            cell.content,
                                            sampleData,
                                            previewWithData
                                          )}
                                        </span>
                                      ) : (
                                        renderFormattedContent(
                                          cell.content,
                                          sampleData,
                                          previewWithData
                                        )
                                      )}
                                    </div>
                                  )}

                                  {/* Tirador derecho para personalizar el ancho de ESTA celda individual */}
                                  {isCellSelected && !el.locked && !isCellEditing && (
                                    <div
                                      title="Arrastrar para cambiar el ancho solo de esta celda"
                                      onPointerDown={(e) =>
                                        startResizeCell(e, tableEl, rIdx, cIdx)
                                      }
                                      className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-2.5 h-4 bg-blue-700 hover:bg-blue-900 border border-white rounded-xs cursor-ew-resize z-30 touch-none shadow-xs"
                                    />
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })}
                      {tableEl.footerRowLabel && (
                        <div
                          className="w-full overflow-hidden shrink-0 relative whitespace-pre-wrap break-words bg-white"
                          style={{
                            height: footerH,
                            padding: padPx,
                            borderTop:
                              tableEl.cells.length === 0 && borderPx > 0
                                ? `${borderPx}px solid ${tableEl.borderColor}`
                                : 'none',
                            borderLeft:
                              borderPx > 0
                                ? `${borderPx}px solid ${tableEl.borderColor}`
                                : 'none',
                            borderRight:
                              borderPx > 0
                                ? `${borderPx}px solid ${tableEl.borderColor}`
                                : 'none',
                            borderBottom:
                              borderPx > 0
                                ? `${borderPx}px solid ${tableEl.borderColor}`
                                : 'none',
                            fontFamily: mapFpdfFontToCss(
                              tableEl.cells[1]?.[0]?.textStyle.fontFamily ?? 'Arial'
                            ),
                            fontSize: ptToPx(
                              tableEl.footerRowFontSizePt ??
                                tableEl.cells[1]?.[0]?.textStyle.fontSizePt ??
                                8.5,
                              zoom
                            ),
                            lineHeight: `${mmToPx(
                              tableEl.footerRowLineHeightMm ?? 4.0,
                              zoom
                            )}px`,
                            color: '#0F172A',
                          }}
                        >
                          <span className="font-bold">{tableEl.footerRowLabel}</span>{' '}
                          <span>
                            {renderFormattedContent(
                              tableEl.footerRowValueKey
                                ? `{{${tableEl.footerRowValueKey}}}`
                                : '',
                              sampleData,
                              previewWithData
                            )}
                          </span>
                          {isSelected && !el.locked && (
                            <div
                              title="Arrastrar para cambiar el alto de Recomendaciones"
                              onPointerDown={(e) => startResizeFooter(e, tableEl)}
                              className="absolute left-6 right-6 -bottom-1 h-2 cursor-ns-resize z-30 flex items-center justify-center touch-none group/fhandle"
                            >
                              <span className="w-10 h-1 rounded-full bg-blue-500/70 group-hover/fhandle:bg-blue-700" />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    {renderResizeHandles(el)}
                  </div>
                );
              }

              return null;
            })}

            {/* Guías inteligentes de alineación con otros cuadros y márgenes */}
            {activeGuides.x.map((gx, i) => (
              <div
                key={`gx_${i}_${gx}`}
                className="absolute top-0 bottom-0 border-l border-dashed border-rose-500 pointer-events-none z-40"
                style={{ left: mmToPx(gx, zoom) }}
              />
            ))}
            {activeGuides.y.map((gy, i) => (
              <div
                key={`gy_${i}_${gy}`}
                className="absolute left-0 right-0 border-t border-dashed border-rose-500 pointer-events-none z-40"
                style={{ top: mmToPx(gy, zoom) }}
              />
            ))}

            {/* Línea roja de límite de Página 1 y sombreado rojo si sobrepasa */}
            <div
              className={`absolute left-0 right-0 pointer-events-none z-30 ${
                isTemplateOverflowing
                  ? 'bg-red-500/12 border-t-2 border-dashed border-red-600'
                  : 'border-t border-dashed border-red-300/80'
              }`}
              style={{
                top: pageBottomLimitPx,
                bottom: 0,
              }}
            >
              {isTemplateOverflowing ? (
                <span className="inline-block bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-br shadow-xs">
                  LÍMITE PÁGINA 1 — Sobrepasa (+{templateExcessMm.toFixed(1)} mm)
                </span>
              ) : (
                <span className="inline-block bg-red-50/90 text-red-500 text-[9px] font-medium px-1.5 py-0.5 border-r border-b border-red-200 rounded-br">
                  Límite Página 1 ({pageBottomLimitMm.toFixed(0)} mm)
                </span>
              )}
            </div>
            {sheetRenderHeightPx > paperHeightPx + 1 && (
              <div
                className="absolute left-0 right-0 pointer-events-none border-t border-red-700 z-30"
                style={{ top: paperHeightPx }}
              >
                <span className="inline-block float-right bg-red-700 text-white text-[9px] font-semibold px-1.5 py-0.5 rounded-bl">
                  Fin hoja física ({heightMm.toFixed(0)} mm)
                </span>
              </div>
            )}

            {/* Mensaje guía si el lienzo está vacío */}
            {elements.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="text-center max-w-xs px-6">
                  <p className="text-sm font-medium text-slate-500">
                    Hoja en blanco lista para diseñar
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Usa la barra superior para insertar cuadros de texto, imágenes, tablas o marcadores {'{{campo}}'}.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Pie limpio de metadatos de hoja (texto sin cápsulas) */}
        <div className="ml-6 mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 tabular-nums max-w-full">
          <span>{presetInfo.label}</span>
          <span aria-hidden="true">·</span>
          <span>{page.orientation === 'portrait' ? 'Vertical' : 'Horizontal'}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-code">
            {widthMm.toFixed(1)} × {heightMm.toFixed(1)} mm
          </span>
          {selectedElement && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-slate-700 font-medium">
                {selectedElement.name}: X {selectedElement.xMm.toFixed(1)} mm, Y{' '}
                {selectedElement.yMm.toFixed(1)} mm ({selectedElement.widthMm.toFixed(1)} ×{' '}
                {selectedElement.heightMm.toFixed(1)} mm)
              </span>
            </>
          )}
          {dragState?.moved && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-blue-700 font-medium">Moviendo...</span>
            </>
          )}
        </div>
      </div>
    </main>
  );
};
