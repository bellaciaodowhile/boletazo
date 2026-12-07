export type PaperPreset =
  | 'a4'
  | 'a3'
  | 'a5'
  | 'b5'
  | 'carta'
  | 'oficio'
  | 'oficio_mx'
  | 'media_carta'
  | 'tabloide'
  | 'ejecutivo'
  | 'personalizado';
export type Orientation = 'portrait' | 'landscape';

export type FpdfFontFamily = 'Arial' | 'Times' | 'Courier';
export type TextAlign = 'L' | 'C' | 'R' | 'J';

export interface TextStyle {
  fontFamily: FpdfFontFamily;
  fontSizePt: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  color: string; // Hex #RRGGBB
  align: TextAlign;
  lineHeightMm: number;
}

export interface BoxAppearance {
  fillColor: string | null; // Hex or null for transparent
  borderColor: string; // Hex
  borderWidthMm: number; // 0 = no border
  paddingMm: number;
}

export interface BaseElement {
  id: string;
  name: string;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  locked?: boolean;
}

export interface TextElement extends BaseElement {
  type: 'text';
  content: string;
  textStyle: TextStyle;
  appearance: BoxAppearance;
}

export interface ImageElement extends BaseElement {
  type: 'image';
  src: string; // Data URL or path
  phpPathOverride: string; // Optional PHP path or {{campo}}
  imageFormat: 'PNG' | 'JPG' | 'AUTO';
  preserveAspectRatio: boolean;
  borderColor: string;
  borderWidthMm: number;
}

export interface TableCell {
  id: string;
  content: string;
  textStyle: TextStyle;
  fillColor: string | null;
  widthMm?: number; // Optional per-cell custom width (overrides columnWidthsMm[col])
}

export interface TableElement extends BaseElement {
  type: 'table';
  columnWidthsMm: number[];
  rowHeightsMm: number[];
  cells: TableCell[][]; // [rowIndex][colIndex]
  borderColor: string;
  borderWidthMm: number;
  cellPaddingMm: number;
  dynamicRowsKey?: string; // Optional PHP array key for dynamic rows
  dynamicMode?: 'summary' | 'literal_matrix';
  footerRowLabel?: string; // Optional full-width bold label at bottom of table (e.g. 'Recomendaciones:')
  footerRowValueKey?: string; // Optional dynamic field key appended to footer row
  footerRowHeightMm?: number;
  footerRowFontSizePt?: number;
  footerRowLineHeightMm?: number;
}

export interface ShapeElement extends BaseElement {
  type: 'line' | 'rect';
  strokeColor: string;
  strokeWidthMm: number;
  fillColor: string | null;
}

export type CanvasElement = TextElement | ImageElement | TableElement | ShapeElement;

export interface PageMargins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface PageConfig {
  preset: PaperPreset;
  orientation: Orientation;
  customWidthMm: number;
  customHeightMm: number;
  margins: PageMargins;
}

export interface TemplateDocument {
  id: string;
  name: string;
  description: string;
  updatedAt: string;
  page: PageConfig;
  elements: CanvasElement[];
  sampleData: Record<string, string>;
}

export interface SelectedCellRef {
  elementId: string;
  row: number;
  col: number;
}
