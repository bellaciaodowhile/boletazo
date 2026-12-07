import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  ParsedSapceRoster,
  PdfTextItemBox,
  parseSapcePages,
} from './sapceCoreParser';

if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

export type { ParsedPdfStudent, ParsedSapceRoster } from './sapceCoreParser';
export { classifyCedula, formatSpanishName, normalizeGradoEscolar, parseSapcePages } from './sapceCoreParser';

export async function parseSapceRosterPdfFile(file: File): Promise<ParsedSapceRoster> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
  });
  const pdf = await loadingTask.promise;

  const pages: PdfTextItemBox[][] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const textContent = await page.getTextContent();
    const items: PdfTextItemBox[] = [];
    for (const rawItem of textContent.items) {
      if ('str' in rawItem && rawItem.str.trim() !== '') {
        items.push({
          str: rawItem.str.trim(),
          x: Number(rawItem.transform?.[4] ?? 0),
          y: Number(rawItem.transform?.[5] ?? 0),
          width: Number(rawItem.width ?? 0),
          height: Number(rawItem.height ?? 0),
        });
      }
    }
    pages.push(items);
  }

  return parseSapcePages(pages, file.name);
}
