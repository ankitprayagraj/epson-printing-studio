import type {
  ArtworkItem,
  ColorTabSettings,
  LayoutSettings,
  PrinterTabSettings,
  SubstrateMode,
  UnitSystem,
  ViewChannelMode,
  WhiteTabSettings
} from './types.ts';

export interface WorkTemplate {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  unit: UnitSystem;
  viewMode: ViewChannelMode;
  substrate: SubstrateMode;
  zoom: number;
  layout: LayoutSettings;
  printer: PrinterTabSettings;
  color: ColorTabSettings;
  white: WhiteTabSettings;
  artworks: ArtworkItem[];
}

export const WORK_TEMPLATES_STORAGE_KEY = 'acrorip_work_templates_v1';

function makeTemplateId(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? `tpl-${crypto.randomUUID()}`
    : `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function cloneArtworks(artworks: ArtworkItem[]): ArtworkItem[] {
  return artworks.map((art) => ({ ...art }));
}

export function createWorkTemplate(params: {
  name: string;
  unit: UnitSystem;
  viewMode: ViewChannelMode;
  substrate: SubstrateMode;
  zoom: number;
  layout: LayoutSettings;
  printer: PrinterTabSettings;
  color: ColorTabSettings;
  white: WhiteTabSettings;
  artworks: ArtworkItem[];
}): WorkTemplate {
  const now = new Date().toISOString();
  const cleanName = params.name.trim() || `Template ${now.slice(0, 10)}`;

  return {
    id: makeTemplateId(),
    name: cleanName,
    createdAt: now,
    updatedAt: now,
    unit: params.unit,
    viewMode: params.viewMode,
    substrate: params.substrate,
    zoom: params.zoom,
    layout: { ...params.layout },
    printer: { ...params.printer, channelMap: [...params.printer.channelMap] },
    color: { ...params.color },
    white: { ...params.white },
    artworks: cloneArtworks(params.artworks)
  };
}

export function buildDuplicateTemplateName(
  sourceName: string,
  existingNames: string[]
): string {
  const nameSet = new Set(existingNames.map((n) => n.toLowerCase()));
  const base = sourceName.replace(/ \(Copy(?: \d+)?\)$/i, '').trim();
  const firstCandidate = `${base} (Copy)`;
  if (!nameSet.has(firstCandidate.toLowerCase())) {
    return firstCandidate;
  }

  let index = 2;
  while (nameSet.has(`${base} (Copy ${index})`.toLowerCase())) {
    index += 1;
  }
  return `${base} (Copy ${index})`;
}

export function duplicateWorkTemplate(
  templates: WorkTemplate[],
  targetId: string
): { templates: WorkTemplate[]; duplicated: WorkTemplate | null } {
  const source = templates.find((t) => t.id === targetId);
  if (!source) {
    return { templates, duplicated: null };
  }

  const now = new Date().toISOString();
  const duplicated: WorkTemplate = {
    ...source,
    id: makeTemplateId(),
    name: buildDuplicateTemplateName(
      source.name,
      templates.map((t) => t.name)
    ),
    createdAt: now,
    updatedAt: now,
    layout: { ...source.layout },
    printer: { ...source.printer, channelMap: [...source.printer.channelMap] },
    color: { ...source.color },
    white: { ...source.white },
    artworks: cloneArtworks(source.artworks)
  };

  return {
    templates: [duplicated, ...templates],
    duplicated
  };
}

export function renameWorkTemplate(
  templates: WorkTemplate[],
  targetId: string,
  nextName: string
): WorkTemplate[] {
  const trimmed = nextName.trim();
  if (!trimmed) {
    return templates;
  }

  const now = new Date().toISOString();
  return templates.map((t) =>
    t.id === targetId ? { ...t, name: trimmed, updatedAt: now } : t
  );
}

export function deleteWorkTemplate(
  templates: WorkTemplate[],
  targetId: string
): WorkTemplate[] {
  return templates.filter((t) => t.id !== targetId);
}

export function findWorkTemplate(
  templates: WorkTemplate[],
  nameOrId: string
): WorkTemplate | null {
  const needle = nameOrId.trim().toLowerCase();
  if (!needle) return null;
  return (
    templates.find((t) => t.id.toLowerCase() === needle) ??
    templates.find((t) => t.name.toLowerCase() === needle) ??
    templates.find((t) => t.name.toLowerCase().includes(needle)) ??
    null
  );
}

export function loadWorkTemplatesFromStorage(): WorkTemplate[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(WORK_TEMPLATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WorkTemplate[]) : [];
  } catch {
    return [];
  }
}

export function saveWorkTemplatesToStorage(templates: WorkTemplate[]): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(
      WORK_TEMPLATES_STORAGE_KEY,
      JSON.stringify(templates)
    );
    return true;
  } catch {
    return false;
  }
}
