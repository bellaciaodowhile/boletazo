import { TemplateDocument } from '../types/template';

const STORAGE_KEY_TEMPLATES = 'pliego_fpdf_saved_templates_v1';
const STORAGE_KEY_ACTIVE_DOC = 'pliego_fpdf_active_doc_v1';

export function loadSavedTemplates(): TemplateDocument[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_TEMPLATES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTemplatesList(templates: TemplateDocument[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_TEMPLATES, JSON.stringify(templates));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function upsertSavedTemplate(doc: TemplateDocument): TemplateDocument[] {
  const existing = loadSavedTemplates();
  const stamped: TemplateDocument = {
    ...doc,
    updatedAt: new Date().toISOString(),
  };
  const idx = existing.findIndex((t) => t.id === stamped.id);
  const next = idx >= 0
    ? existing.map((t, i) => (i === idx ? stamped : t))
    : [stamped, ...existing];
  saveTemplatesList(next);
  return next;
}

export function deleteSavedTemplate(id: string): TemplateDocument[] {
  const existing = loadSavedTemplates();
  const next = existing.filter((t) => t.id !== id);
  saveTemplatesList(next);
  return next;
}

export function loadActiveDocument(): TemplateDocument | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ACTIVE_DOC);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.page && Array.isArray(parsed.elements)) {
      return parsed as TemplateDocument;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveActiveDocument(doc: TemplateDocument): void {
  try {
    localStorage.setItem(STORAGE_KEY_ACTIVE_DOC, JSON.stringify(doc));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function exportTemplateAsJsonFile(doc: TemplateDocument): void {
  const slug = doc.name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '') || 'plantilla';
  const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}.pliego.json`;
  a.click();
  URL.revokeObjectURL(url);
}
